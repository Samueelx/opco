import prisma from "../lib/prisma.js";

export const confirmUserData = async (req, res, next) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ message: "Email is required!" });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(401).json({ message: "Invalid Credentials" });
    }

    if (!user.verified) {
      return res
        .status(401)
        .json({ message: "User is not verified! Contact your administrator." });
    }

    next();
  } catch (error) {
    res.status(500).json({
      message: "Failed to verify user account!",
    });
  }
};
