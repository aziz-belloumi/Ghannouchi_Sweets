import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OrderDetail, OrderStatus, OrderSummary, PagedResult } from '../../../core/models/api.models';

export interface OrdersQuery {
  status: OrderStatus | null;
  search: string;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/orders`;

  list(query: OrdersQuery): Observable<PagedResult<OrderSummary>> {
    let params = new HttpParams().set('page', query.page).set('pageSize', query.pageSize);
    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.search.trim()) {
      params = params.set('search', query.search.trim());
    }
    return this.http.get<PagedResult<OrderSummary>>(this.baseUrl, { params });
  }

  get(id: string): Observable<OrderDetail> {
    return this.http.get<OrderDetail>(`${this.baseUrl}/${id}`);
  }

  changeStatus(id: string, status: OrderStatus): Observable<OrderDetail> {
    return this.http.patch<OrderDetail>(`${this.baseUrl}/${id}/status`, { status });
  }
}
