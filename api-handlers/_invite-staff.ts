import nodemailer from "nodemailer";

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { email, password, role } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    const dashboardUrl = process.env.DASHBOARD_URL || "https://yourdomain.com/login"; 

    if (!emailUser || !emailPass) {
      console.warn("Email configuration missing, cannot send invite email");
      return res.status(500).json({ error: "Email configuration missing" });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: emailUser, pass: emailPass },
    });

    await transporter.sendMail({
      from: `"Website Admin" <${emailUser}>`,
      to: email,
      subject: `You have been invited as a ${role}!`,
      text: `Welcome to the team!\n\nYou have been added as a ${role}. You can log in using your email and the following temporary password:\n\nPassword: ${password}\n\nPlease log in here and change your password immediately:\n${dashboardUrl}`,
      html: `<p>Welcome to the team!</p>
             <p>You have been added as a <strong>${role}</strong>.</p>
             <p>You can log in using your email and the following temporary password:</p>
             <p><strong>Password:</strong> ${password}</p>
             <br/>
             <p><a href="${dashboardUrl}">Click here to log in</a> and change your password immediately.</p>`
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Failed to send invite email:", error);
    return res.status(500).json({ error: "Failed to send invite email" });
  }
}
