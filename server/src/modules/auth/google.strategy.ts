import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { AppDataSource } from '../../config/data-source.js';
import { User } from '../../entities/User.js';

export function initGooglePassport() {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    console.warn('GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set - Google login disabled');
    return;
  }

  const userRepo = AppDataSource.getRepository(User);

  async function makeUniqueUsername(base: string): Promise<string> {
    const clean = base.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'user';
    let candidate = clean.slice(0, 16);
    let counter = 1;
    while (await userRepo.findOneBy({ username: candidate })) {
      candidate = `${clean.slice(0, 14)}${counter++}`;
    }
    return candidate;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `${process.env.API_URL}/api/auth/google/callback`,
        scope: ['profile', 'email'],
        state: true,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const emailObj = profile.emails?.[0];
          const email = emailObj?.value?.toLowerCase();
          const emailVerifiedByGoogle = emailObj?.verified !== false;

          if (!email || !emailVerifiedByGoogle) {
            return done(null, false, { message: 'Google did not provide a verified email' });
          }

          let user = await userRepo.findOneBy({ googleId: profile.id });

          if (!user) {
            const existingByEmail = await userRepo.findOneBy({ email });

            if (existingByEmail) {
              if (!existingByEmail.emailVerified) {
                return done(null, false, {
                  message:
                    'An unverified account with this email already exists. Verify your email or sign in with password.',
                });
              }

              user = existingByEmail;
              user.googleId = profile.id;
              if (!user.avatarUrl && profile.photos?.[0]?.value) {
                user.avatarUrl = profile.photos[0].value;
              }
              await userRepo.save(user);
            } else {
              user = userRepo.create({
                email,
                googleId: profile.id,
                username: await makeUniqueUsername(email.split('@')[0] || 'user'),
                displayName: profile.displayName || 'Google User',
                avatarUrl: profile.photos?.[0]?.value,
                emailVerified: true,
              });
              await userRepo.save(user);
            }
          } else {
            if (!user.emailVerified) {
              user.emailVerified = true;
            }
            if (!user.avatarUrl && profile.photos?.[0]?.value) {
              user.avatarUrl = profile.photos[0].value;
            }
            await userRepo.save(user);
          }

          done(null, user);
        } catch (error) {
          done(error as Error);
        }
      },
    ),
  );
}