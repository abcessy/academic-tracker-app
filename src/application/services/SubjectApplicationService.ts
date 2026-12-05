import crypto from 'crypto';
import { Subject } from '../../domain/entities/Subject.ts';
import { IDatabase } from '../../domain/repositories/Interfaces.ts';
import {
  CreateSubjectInput,
  SubjectDTO,
  UpdateSubjectInput,
} from '../dtos/Contracts.ts';

export class SubjectApplicationService {
  private readonly db: IDatabase;

  constructor(db: IDatabase) {
    this.db = db;
  }

  async listSubjects(userId: string): Promise<SubjectDTO[]> {
    const subjects = await this.db.subjects.findAllByUserId(userId);
    return subjects.map((s) => s.toJSON()).sort((a, b) => a.code.localeCompare(b.code));
  }

  async createSubject(userId: string, input: CreateSubjectInput): Promise<SubjectDTO> {
    const errors: Record<string, string> = {};
    if (!input.name?.trim()) errors.name = 'Subject name is required.';
    if (!input.code?.trim()) errors.code = 'Subject code is required.';
    if (!input.instructor?.trim()) errors.instructor = 'Instructor name is required.';
    if (Object.keys(errors).length > 0) {
      const err = new Error('Please fill in all required subject fields.') as Error & {
        fieldErrors?: Record<string, string>;
      };
      err.fieldErrors = errors;
      throw err;
    }

    const subject = new Subject({
      id: crypto.randomUUID(),
      name: input.name,
      code: input.code,
      instructor: input.instructor,
      schedules: input.schedules,
      scheduleDays: input.scheduleDays,
      startTime: input.startTime,
      userId,
      createdAt: new Date().toISOString(),
    });
    await this.db.subjects.save(subject);
    return subject.toJSON();
  }

  async updateSubject(
    userId: string,
    subjectId: string,
    input: UpdateSubjectInput
  ): Promise<SubjectDTO> {
    const existing = await this.db.subjects.findById(subjectId);
    if (!existing || existing.userId !== userId) {
      throw new Error('Subject not found.');
    }

    const errors: Record<string, string> = {};
    if (input.name !== undefined && !input.name.trim()) {
      errors.name = 'Subject name is required.';
    }
    if (input.code !== undefined && !input.code.trim()) {
      errors.code = 'Subject code is required.';
    }
    if (input.instructor !== undefined && !input.instructor.trim()) {
      errors.instructor = 'Instructor name is required.';
    }
    if (Object.keys(errors).length > 0) {
      const err = new Error('Please fill in all required subject fields.') as Error & {
        fieldErrors?: Record<string, string>;
      };
      err.fieldErrors = errors;
      throw err;
    }

    existing.updateDetails(input);
    await this.db.subjects.save(existing);
    return existing.toJSON();
  }

  async deleteSubject(userId: string, subjectId: string): Promise<void> {
    const existing = await this.db.subjects.findById(subjectId);
    if (!existing || existing.userId !== userId) {
      throw new Error('Subject not found.');
    }
    const linkedDeadlines = await this.db.deadlines.findBySubjectId(subjectId);
    if (linkedDeadlines.length > 0) {
      throw new Error(
        `Cannot delete ${existing.code} while ${linkedDeadlines.length} deadline(s) are assigned to it.`
      );
    }
    await this.db.subjects.delete(subjectId);
  }
}
