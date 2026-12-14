const SCHOOL_EMAIL_DOMAINS = ['tensorschool.com', 'students.tensorschool.com', 'algouniversity.com'];
const EMAIL_FORMAT = /^[^\s@]+@([^\s@]+)$/;

export const SCHOOL_EMAIL_MESSAGE =
  `Use your school email from one of these domains: ${SCHOOL_EMAIL_DOMAINS.join(', ')}.`;

/** @param {string} value */
export function normalizeStudentEmail(value) {
  const email = value.trim().toLowerCase();
  const match = EMAIL_FORMAT.exec(email);
  return email.length <= 254 && match && SCHOOL_EMAIL_DOMAINS.includes(match[1]) ? email : null;
}

/** Staff (host-eligible) addresses: school domains except the student one. @param {string} email */
export function isStaffEmail(email) {
  const domain = email.split('@')[1];
  return domain === 'tensorschool.com' || domain === 'algouniversity.com';
}
