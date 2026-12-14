
const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendMail({ from, to, subject, text }) {
  const result = await resend.emails.send({
    from: process.env.EMAIL_FROM || "TweetIt <onboarding@resend.dev>",
    to,
    subject,
    text,
  });

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result;
}

module.exports = { sendMail };
