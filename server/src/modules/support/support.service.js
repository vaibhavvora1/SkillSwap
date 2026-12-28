import { cleanText } from '../../utils/sanitize.js';
import { SupportTicket } from './support.model.js';

export async function createTicket({ userId, name, email, category, subject, message }) {
  const ticket = await SupportTicket.create({
    userId: userId || undefined,
    name: cleanText(name),
    email: email.trim().toLowerCase(),
    category,
    subject: cleanText(subject),
    message: cleanText(message),
  });

  return {
    id: String(ticket._id),
    category: ticket.category,
    subject: ticket.subject,
    status: ticket.status,
    createdAt: ticket.createdAt,
  };
}
