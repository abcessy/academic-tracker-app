import { UserRole } from '../value-objects/Enums.ts';

export interface UserProps {
  id: string;
  email: string;
  name: string;
  googleId: string;
  passwordHash?: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUserProps {
  id: string;
  email: string;
  name: string;
  googleId: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export class User {
  readonly id: string;
  email: string;
  name: string;
  googleId: string;
  passwordHash?: string;
  role: UserRole;
  readonly createdAt: string;
  updatedAt: string;

  constructor(props: UserProps) {
    if (!props.email.trim()) {
      throw new Error('User email is required.');
    }
    if (!props.name.trim()) {
      throw new Error('User name is required.');
    }
    this.id = props.id;
    this.email = props.email.trim().toLowerCase();
    this.name = props.name.trim();
    this.googleId = props.googleId;
    this.passwordHash = props.passwordHash;
    this.role = props.role;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  toJSON(): UserProps {
    return {
      id: this.id,
      email: this.email,
      name: this.name,
      googleId: this.googleId,
      passwordHash: this.passwordHash,
      role: this.role,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  toSafeJSON(): SafeUserProps {
    return {
      id: this.id,
      email: this.email,
      name: this.name,
      googleId: this.googleId,
      role: this.role,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
