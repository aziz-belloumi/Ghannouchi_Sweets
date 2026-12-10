import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateCustomBoxRequest, PlacedOrder } from '../models/catalog.models';
import { MyOrderDetail, MyOrderSummary } from '../models/order.models';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/orders`;

  place(payload: CreateCustomBoxRequest): Observable<PlacedOrder> {
    return this.http.post<PlacedOrder>(`${this.apiUrl}/custom-box`, payload);
  }

  mine(): Observable<MyOrderSummary[]> {
    return this.http.get<MyOrderSummary[]>(`${this.apiUrl}/mine`);
  }

  get(id: string): Observable<MyOrderDetail> {
    return this.http.get<MyOrderDetail>(`${this.apiUrl}/${id}`);
  }

  cancel(id: string): Observable<MyOrderDetail> {
    return this.http.post<MyOrderDetail>(`${this.apiUrl}/${id}/cancel`, {});
  }
}
