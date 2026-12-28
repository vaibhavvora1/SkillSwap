import { clearAuthCookies } from '../../utils/tokens.js';
import * as userService from './user.service.js';

export async function getMe(req, res) {
  const user = await userService.getMe(req.user.id);
  res.status(200).json({ success: true, data: { user } });
}

export async function updateMe(req, res) {
  const user = await userService.updateMe(req.user.id, req.body);
  res.status(200).json({ success: true, data: { user } });
}

export async function deleteMe(req, res) {
  await userService.deleteMe(req.user.id, req.body.password);
  clearAuthCookies(res);
  res.status(200).json({ success: true, data: { message: 'Account deleted' } });
}

export async function getMyProfile(req, res) {
  const profile = await userService.getMyProfile(req.user.id);
  res.status(200).json({ success: true, data: { profile } });
}

export async function updateMyProfile(req, res) {
  const profile = await userService.updateMyProfile(req.user.id, req.body);
  res.status(200).json({ success: true, data: { profile } });
}

export async function replaceProfileSkills(req, res) {
  const profile = await userService.replaceProfileSkills(req.user.id, req.validated.body);
  res.status(200).json({ success: true, data: { profile } });
}

export async function addLearningPreference(req, res) {
  const result = await userService.addLearningPreference(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: result });
}

export async function updateLearningPreference(req, res) {
  const preference = await userService.updateLearningPreference(
    req.user.id,
    req.validated.params.preferenceId,
    req.validated.body,
  );
  res.status(200).json({ success: true, data: { preference } });
}

export async function deleteLearningPreference(req, res) {
  await userService.deleteLearningPreference(req.user.id, req.validated.params.preferenceId);
  res.status(200).json({ success: true, data: { message: 'Learning preference removed' } });
}

export async function getPublicProfile(req, res) {
  const profile = await userService.getPublicProfile(req.params.id, req.user?.id);
  res.status(200).json({ success: true, data: { profile } });
}

export async function blockUser(req, res) {
  await userService.blockUser(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { message: 'User blocked' } });
}

export async function unblockUser(req, res) {
  await userService.unblockUser(req.user.id, req.params.id);
  res.status(200).json({ success: true, data: { message: 'User unblocked' } });
}
