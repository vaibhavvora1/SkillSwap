import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Skill } from '../modules/skills/skill.taxonomy.model.js';

const SKILLS = {
  Programming: [
    ['JavaScript', ['JS']],
    ['TypeScript', ['TS']],
    ['Python', []],
    ['Java', []],
    ['React', ['ReactJS', 'React.js']],
    ['Node.js', ['Node', 'NodeJS']],
    ['MongoDB', ['Mongo']],
    ['SQL', ['MySQL', 'PostgreSQL']],
    ['HTML & CSS', ['HTML', 'CSS']],
    ['Git & GitHub', ['Git']],
  ],
  Design: [
    ['UI/UX Design', ['UX', 'UI']],
    ['Figma', []],
    ['Canva', []],
    ['Photoshop', []],
    ['Logo Design', []],
    ['Video Editing', ['Premiere', 'CapCut']],
  ],
  Languages: [
    ['English Speaking', ['Spoken English']],
    ['Hindi', []],
    ['Gujarati', []],
    ['French', []],
    ['German', []],
    ['Spanish', []],
  ],
  Business: [
    ['SEO', ['Search Engine Optimization']],
    ['Social Media Marketing', ['SMM']],
    ['Excel', ['Microsoft Excel', 'Spreadsheets']],
    ['Public Speaking', []],
    ['Resume Writing', ['CV']],
    ['Interview Preparation', ['Mock Interview']],
  ],
  Creative: [
    ['Guitar', []],
    ['Singing', []],
    ['Photography', []],
    ['Drawing', ['Sketching']],
    ['Creative Writing', []],
  ],
  Lifestyle: [
    ['Yoga', []],
    ['Cooking', []],
    ['Chess', []],
    ['Fitness', ['Workout']],
  ],
};

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const ops = Object.entries(SKILLS).flatMap(([category, list]) =>
  list.map(([name, aliases]) => ({
    updateOne: {
      filter: { slug: slugify(name) },
      update: { $setOnInsert: { name, slug: slugify(name), aliases, category, status: 'approved' } },
      upsert: true,
    },
  })),
);

await mongoose.connect(env.MONGODB_URI);
const result = await Skill.bulkWrite(ops);
logger.info({ added: result.upsertedCount, total: ops.length }, 'skills seeded');
await mongoose.disconnect();
