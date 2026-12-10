import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ReportBasis, SalesReport } from '../../../core/models/api.models';
import { DateRange } from './report-period';

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);

  sales(range: DateRange, basis: ReportBasis): Observable<SalesReport> {
    const params = new HttpParams().set('from', range.from).set('to', range.to).set('basis', basis);
    return this.http.get<SalesReport>(`${environment.apiUrl}/admin/reports/sales`, { params });
  }
}
