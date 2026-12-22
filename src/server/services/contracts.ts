import type { Enquiry, EnquirySubmission } from "../../shared/enquiry";

export interface HealthCheckService {
  ping(): Promise<void>;
}

export interface NewEnquiryRecord {
  id: string;
  name: string;
  phone: string;
  movingFrom: string;
  movingTo: string;
  movingDate: string | null;
  service: string;
  language: EnquirySubmission["lang"];
  idempotencyKey?: string | null;
  requestHash?: string | null;
}

export interface EnquiryInsertResult {
  id: string;
  created: boolean;
  requestHash?: string | null;
}

export interface EnquiryRepository {
  insertEnquiry(record: NewEnquiryRecord): Promise<EnquiryInsertResult | void>;
}

export type DatabaseService = HealthCheckService & EnquiryRepository;

export type OwnerEmailPayload = Enquiry & Pick<EnquirySubmission, "lang"> & { id: string };

export interface EmailNotifier {
  notifyOwner(payload: OwnerEmailPayload): Promise<void>;
}
