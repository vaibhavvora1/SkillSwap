import * as skillService from './skill.service.js';
import * as skillOfferingService from './skillOffering.service.js';

export async function searchSkills(req, res) {
  const { q, limit } = req.validated.query;
  const items = await skillService.searchApprovedSkills(q, limit);
  res.status(200).json({ success: true, data: { items } });
}

export async function suggestSkill(req, res) {
  const result = await skillService.suggestSkill(req.user.id, req.validated.body);
  res.status(201).json({ success: true, data: result });
}

export async function getSkillDetail(req, res) {
  const skill = await skillService.getApprovedSkillById(req.validated.params.id);
  res.status(200).json({ success: true, data: { skill } });
}

export async function listSkillTeachers(req, res) {
  const { limit, cursor } = req.validated.query;
  const result = await skillService.listSkillTeachers(
    req.validated.params.id,
    req.user.id,
    { limit, cursor },
  );
  res.status(200).json({ success: true, data: result });
}

export async function listPublic(req, res) {
  const result = await skillOfferingService.listPublicSkills(req.validated.query);
  res.status(200).json({ success: true, data: result });
}

export async function listMine(req, res) {
  const skills = await skillOfferingService.listMySkills(req.user.id);
  res.status(200).json({ success: true, data: { skills } });
}

export async function create(req, res) {
  const skill = await skillOfferingService.createSkill(req.user.id, req.body);
  res.status(201).json({ success: true, data: { skill } });
}

export async function update(req, res) {
  const skill = await skillOfferingService.updateMySkill(req.params.id, req.user.id, req.body);
  res.status(200).json({ success: true, data: { skill } });
}

export async function remove(req, res) {
  await skillOfferingService.deleteMySkill(req.params.id, req.user.id);
  res.status(200).json({ success: true, data: { message: 'Skill removed' } });
}
