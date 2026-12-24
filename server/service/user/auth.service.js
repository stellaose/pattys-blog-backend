import crypto from "crypto";
import { Auth } from "../../models/user/auth.model.js";
import { createId } from "../../utils/helper.js";

export const AuthService = {
  getUserByEmail: async email => {
    return await Auth.findOne({
      email: email.toLowerCase(),
    });
  },

  getUserByUsername: async username => {
    return await Auth.findOne({ user_name: username.toLowerCase() });
  },

  getUserByUserId: async userId => {
    return await Auth.findOne({ userId });
  },

  getAuthorDetailsByUserIds: async userIds => {
    const authors = await Auth.find({ userId: { $in: [...new Set(userIds)] } })
      .select("userId first_name last_name user_name -_id")
      .lean();
    return new Map(authors.map(author => [author.userId, author]));
  },
  
  getUserByPhoneNumber: async phoneNumber => {
    return await Auth.findOne({ phone_number: phoneNumber });
  },

  getUserByGoogleId: async googleId => {
    return await Auth.findOne({ googleId });
  },

  // ~ adds 4 digits until the username is free, e.g. "ada" -> "ada4821"
  getAvailableUsername: async base => {
    let candidate = base;
    for (let attempt = 0; attempt < 5; attempt++) {
      if (!(await Auth.findOne({ user_name: candidate }))) return candidate;
      candidate = `${base}${crypto.randomInt(1000, 10000)}`;
    }
    return createId(base, 8).toLowerCase();
  },
};
