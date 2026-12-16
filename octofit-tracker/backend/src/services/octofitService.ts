import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  const input = _input && typeof _input === 'object' ? _input as Record<string, unknown> : {};
  const { userId, teamId, type, minutes } = input;
  if (!isObjectId(userId) || !isObjectId(teamId)) throw httpError(400, 'A valid userId and teamId are required');
  if (typeof type !== 'string' || !type.trim()) throw httpError(400, 'Activity type is required');
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) throw httpError(400, 'Minutes must be a positive number');

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id').lean(),
    Team.findById(teamId).select('_id').lean(),
  ]);
  if (!user) throw httpError(404, 'User not found');
  if (!team) throw httpError(404, 'Team not found');

  const activity = await Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  const input = _input && typeof _input === 'object' ? _input as Record<string, unknown> : {};
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const mascot = typeof input.mascot === 'string' && input.mascot.trim() ? input.mascot.trim() : `${name} mascot`;
  if (!name) throw httpError(400, 'Team name is required');

  const members = Array.isArray(input.members)
    ? input.members.filter((member): member is string => isObjectId(member))
    : [];
  if (Array.isArray(input.members) && members.length !== input.members.length) throw httpError(400, 'Team members must be valid user IDs');
  if (members.length) {
    const count = await User.countDocuments({ _id: { $in: members } });
    if (count !== members.length) throw httpError(404, 'One or more team members were not found');
  }

  const team = await Team.create({ name, mascot, members });
  return team.toObject();
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teams = await Team.find({ _id: { $in: totals.map((entry) => entry._id) } }).lean();
  const byTeam = new Map(teams.map((team) => [team._id.toString(), team]));
  return totals
    .map((entry) => ({
      teamName: byTeam.get(entry._id.toString())?.name ?? '',
      totalPoints: entry.totalPoints,
    }))
    .filter((entry) => entry.teamName)
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(_userEmail: string) {
  const email = _userEmail.trim().toLowerCase();
  const user = await User.findOne({ email }).lean();
  if (!user) throw httpError(404, 'User not found');

  const recentActivities = await Activity.find({ user: user._id })
    .sort({ occurredAt: -1 })
    .limit(5)
    .lean();
  const recentTypes = recentActivities.map((activity) => activity.type);
  const goal = String(user.fitnessGoal).toLowerCase();
  let focus = goal;
  if (goal === 'endurance' || recentTypes.some((type) => /run|cycle|walk/i.test(type))) focus = 'endurance';
  if (goal === 'strength' || recentTypes.some((type) => /strength|lift/i.test(type))) focus = 'strength';

  const suggestions = await Workout.find({ focus }).lean();
  return suggestions.map((workout) => ({
    ...workout,
    reason: recentTypes.length
      ? `Matched your recent ${recentTypes[0]} activity and ${goal} goal`
      : `Matched your ${goal} fitness goal`,
  }));
}

export { User };
