import jwt from "jsonwebtoken";

export const verifyToken = (req, res, next) => {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({ message: "Not Authorized, no token found!" });
  }

  jwt.verify(token, process.env.JWT_SECRET_KEY, (err, payload) => {
    if (err) {
      return res.status(403).json({ message: "Invalid token!" });
    }

    req.userId = payload.id;
    req.userType = payload.userType;
    req.userVerified = payload.verified;

    next();
  });
};
