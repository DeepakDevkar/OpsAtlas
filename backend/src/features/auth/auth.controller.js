import bcrypt from 'bcrypt';
import { clearAuthCookie, setAuthCookie } from '../../middleware/authenticate.js';
import { TeamMembership } from '../../models/TeamMembership.js';
import { User } from '../../models/User.js';

const BCRYPT_ROUNDS = 12;

function validateCredentials({ displayName, email, password }, includeName) {
  if (
    (includeName && (typeof displayName !== 'string' || !displayName.trim())) ||
    typeof email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return false;
  }
  return true;
}

function publicUser(user) {
  return {
    id: user._id,
    displayName: user.displayName,
    email: user.email,
  };
}

export async function register(request, response, next) {
  try {
    const { displayName, email, password } = request.body ?? {};
    if (!validateCredentials({ displayName, email, password }, true)) {
      return next(
        Object.assign(
          new Error('Provide a name, valid email, and password between 8 and 72 characters'),
          { statusCode: 400 },
        ),
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await User.create({
      displayName: displayName.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    response.status(202).json({
      message: 'If this email can be registered, sign in with your password.',
    });
  } catch (error) {
    if (error.code === 11000) {
      return response.status(202).json({
        message: 'If this email can be registered, sign in with your password.',
      });
    }
    next(error);
  }
}

export async function login(request, response, next) {
  try {
    const { email, password } = request.body ?? {};
    if (!validateCredentials({ email, password }, false)) {
      return next(Object.assign(new Error('Invalid email or password'), { statusCode: 400 }));
    }

    const user = await User.findOne({ email: email.trim().toLowerCase(), status: 'active' }).select(
      '+passwordHash',
    );
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return next(Object.assign(new Error('Invalid email or password'), { statusCode: 401 }));
    }

    setAuthCookie(response, user._id);
    response.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
}

export function logout(_request, response) {
  clearAuthCookie(response);
  response.status(204).end();
}

export async function me(request, response, next) {
  try {
    const memberships = await TeamMembership.find({
      userId: request.user._id,
      status: 'active',
    })
      .select('teamId role')
      .populate('teamId', 'name slug');

    response.json({
      user: publicUser(request.user),
      teams: memberships.map(({ teamId, role }) => ({
        id: teamId._id,
        name: teamId.name,
        slug: teamId.slug,
        role,
      })),
    });
  } catch (error) {
    next(error);
  }
}
