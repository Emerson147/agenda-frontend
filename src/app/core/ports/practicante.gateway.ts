import { Observable } from 'rxjs';
import { PracticanteProfile, UpdatePracticanteRequest } from '../models/practicante.model';

/**
 * Domain Port for reading and updating the authenticated practitioner's profile.
 */
export abstract class PracticanteGatewayPort {
  abstract getProfile(): Observable<PracticanteProfile>;
  abstract updateProfile(payload: UpdatePracticanteRequest): Observable<PracticanteProfile>;
}
