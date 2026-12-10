import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BoxDto,
  CategoryDto,
  CreateCustomBoxRequest,
  CreateFixedBoxRequest,
  OrderResponse,
  SweetDto
} from '../models/catalog.models';

@Injectable({
  providedIn: 'root'
})
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getCategories(): Observable<CategoryDto[]> {
    return this.http.get<CategoryDto[]>(`${this.apiUrl}/categories`);
  }

  getSweets(): Observable<SweetDto[]> {
    return this.http.get<SweetDto[]>(`${this.apiUrl}/sweets`);
  }

  getBoxes(): Observable<BoxDto[]> {
    return this.http.get<BoxDto[]>(`${this.apiUrl}/boxes`);
  }

  createCustomBoxOrder(payload: CreateCustomBoxRequest): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`${this.apiUrl}/orders/custom-box`, payload);
  }

  createFixedBoxOrder(payload: CreateFixedBoxRequest): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(`${this.apiUrl}/orders/fixed-box`, payload);
  }
}
