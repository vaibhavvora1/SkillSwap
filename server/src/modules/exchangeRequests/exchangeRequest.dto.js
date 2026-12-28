import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { Profile } from '../users/profile.model.js';
import { SkillExchangeRequest } from './exchangeRequest.model.js';

const SKILL_FIELDS = 'userId skillName skillNameKey category description experienceLevel teachingExperience preferredFormat availableDays status';
const PARTICIPANT_FIELDS = 'name';

export function populateRequest(query) {
  return query
    .populate({ path: 'senderId', select: PARTICIPANT_FIELDS })
    .populate({ path: 'receiverId', select: PARTICIPANT_FIELDS })
    .populate({ path: 'contextSkillId', select: SKILL_FIELDS, populate: { path: 'userId', select: PARTICIPANT_FIELDS } })
    .populate({ path: 'requestedSkillId', select: SKILL_FIELDS, populate: { path: 'userId', select: PARTICIPANT_FIELDS } })
    .populate({ path: 'offeredSkillId', select: SKILL_FIELDS, populate: { path: 'userId', select: PARTICIPANT_FIELDS } });
}

async function participantProfiles(requests) {
  const ids = [...new Set(requests.flatMap((item) => [
    String(item.senderId?._id),
    String(item.receiverId?._id),
  ]))].filter((id) => id !== 'undefined');
  const profiles = await Profile.find({ userId: mongoose.trusted({ $in: ids }) })
    .select('userId avatarUrl headline')
    .lean();
  return new Map(profiles.map((profile) => [String(profile.userId), profile]));
}

function skillDto(skill) {
  if (!skill?._id) return null;
  return {
    id: String(skill._id),
    userId: String(skill.userId?._id || skill.userId),
    skillName: skill.skillName,
    category: skill.category,
    experienceLevel: skill.experienceLevel,
    teachingExperience: skill.teachingExperience,
    preferredFormat: skill.preferredFormat,
  };
}

function requestDto(request, profiles) {
  const userDto = (user) => {
    const id = String(user?._id || '');
    const profile = profiles.get(id);
    return {
      id,
      name: user?.name || 'SkillSwap Member',
      avatarUrl: profile?.avatarUrl || null,
      headline: profile?.headline || '',
    };
  };
  return {
    id: String(request._id),
    sender: userDto(request.senderId),
    receiver: userDto(request.receiverId),
    contextSkill: skillDto(request.contextSkillId),
    requestedSkill: skillDto(request.requestedSkillId),
    offeredSkill: skillDto(request.offeredSkillId),
    requestType: request.requestType,
    message: request.message || '',
    status: request.status,
    completionConfirmedBy: (request.completionConfirmedBy || []).map(String),
    conversationId: request.conversationId ? String(request.conversationId) : null,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  };
}

export async function formatRequests(requests) {
  const profiles = await participantProfiles(requests);
  return requests.map((request) => requestDto(request, profiles));
}

export async function formatRequest(request) {
  const [formatted] = await formatRequests([request]);
  return formatted;
}

export async function loadRequestForUser(requestId, userId, session) {
  let query = SkillExchangeRequest.findOne({
    _id: requestId,
    $or: [{ senderId: userId }, { receiverId: userId }],
  });
  if (session) query = query.session(session);
  const request = await populateRequest(query).lean();
  if (!request) throw new AppError('NOT_FOUND', 404, [], 'Exchange request not found');
  return request;
}
