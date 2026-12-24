import { OAuth2Client } from "google-auth-library";
import ErrorResponse from "../../utils/ErrorHandler.js";
import logger from "../../logger/logger.js";
import { messagesEnum, statusEnum } from "../../enums/index.js";

// ! "postmessage" is the redirect URI Google uses for popup auth-code logins
const client = () =>
  new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    "postmessage"
  );

// ~ swaps the one-time code from the browser for Google's signed ID token,
// ~ checks it was issued for this app, and returns the person's profile
const GoogleAuthService = async code => {
  const oauth = client();
  let payload;

  try {
    const { tokens } = await oauth.getToken(code);
    const ticket = await oauth.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (error) {
    logger.error(`Google sign-in failed::${error?.message}`);
    throw new ErrorResponse(
      messagesEnum.GOOGLE_AUTH_FAILED,
      statusEnum.statusCode.HTTP_UNAUTHORIZED
    );
  }

  if (!payload?.sub || !payload?.email) {
    throw new ErrorResponse(
      messagesEnum.GOOGLE_AUTH_FAILED,
      statusEnum.statusCode.HTTP_UNAUTHORIZED
    );
  }

  if (!payload.email_verified) {
    throw new ErrorResponse(
      messagesEnum.GOOGLE_EMAIL_NOT_VERIFIED,
      statusEnum.statusCode.HTTP_UNAUTHORIZED
    );
  }

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    first_name: payload.given_name,
    last_name: payload.family_name,
    picture: payload.picture,
  };
};

export default GoogleAuthService;
