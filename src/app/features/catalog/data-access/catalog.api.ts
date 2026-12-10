import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  Box,
  BoxInput,
  Category,
  CategoryInput,
  Sweet,
  SweetInput
} from '../../../core/models/api.models';

/** The four operations every catalog collection supports. */
export interface CrudApi<T, TInput> {
  list(): Observable<T[]>;
  create(input: TInput): Observable<T>;
  update(id: string, input: TInput): Observable<T>;
  setActive(id: string, isActive: boolean): Observable<T>;
}

function crudFor<T, TInput>(http: HttpClient, resource: string): CrudApi<T, TInput> {
  const url = `${environment.apiUrl}/admin/${resource}`;
  return {
    list: () => http.get<T[]>(url),
    create: (input) => http.post<T>(url, input),
    update: (id, input) => http.put<T>(`${url}/${id}`, input),
    setActive: (id, isActive) => http.patch<T>(`${url}/${id}/active`, { isActive })
  };
}

@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);

  readonly categories = crudFor<Category, CategoryInput>(this.http, 'categories');
  readonly sweets = crudFor<Sweet, SweetInput>(this.http, 'sweets');
  readonly boxes = crudFor<Box, BoxInput>(this.http, 'boxes');
}
