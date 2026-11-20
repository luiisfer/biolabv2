import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PatientService, PatientFinancialSummary } from '../../../core/services/patient.service';
import { StudyService } from '../../../core/services/study.service';
import { OrderService } from '../../../core/services/order.service';
import { ResultService } from '../../../core/services/result.service';
import { Patient, Study, StudyProfile, PaymentMethod, CreateOrderPayload, ResultIndicator, StudyParameter, ReferenceRange } from '../../../core/models';
import { PatientFormDialogComponent } from '../../patients/patient-form-dialog/patient-form-dialog.component';
import { OrderSuccessDialogComponent } from '../order-success-dialog/order-success-dialog.component';

export interface CartStudyParam {
  id: string;
  study_id: string;
  code: string;
  name: string;
  data_type: string;
  unit?: string;
  reference_ranges?: ReferenceRange[];
}

export interface CartStudyInfo {
  studyId: string;
  studyName: string;
  studyCode: string;
  sampleType?: string;
  parameters: CartStudyParam[];
}

interface CartItem {
  item_type: 'STUDY' | 'PROFILE';
  id: string;
  name: string;
  code: string;
  price: number;
  discount: number;
  total: number;
  studiesCount?: number;
  sample_type?: string;
  studies: CartStudyInfo[];
}

@Component({
  selector: 'app-order-create',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatChipsModule,
    MatTooltipModule,
    MatDividerModule,
    MatDialogModule,
    MatSnackBarModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="order-create-page">
      <!-- Encabezado -->
      <div class="page-header">
        <div>
          <button mat-button routerLink="/orders" class="back-link">
            <mat-icon>arrow_back</mat-icon> Listado de Órdenes
          </button>
          <h1 class="page-title">Ingreso de Paciente y Generación de Orden</h1>
          <p class="page-subtitle">Recepción, cotización de estudios y emisión de comprobante de laboratorio</p>
        </div>
      </div>

      <div class="main-layout-grid">
        <!-- ===================================================================
             COLUMNA IZQUIERDA: SELECCIÓN DE PACIENTE Y CATÁLOGO DISPONIBLE
             =================================================================== -->
        <div class="catalog-column">
          <!-- 1. TARJETA DE PACIENTE -->
          <mat-card class="section-card medical-card">
            <div class="card-title-row">
              <div class="title-with-icon">
                <mat-icon color="primary">person_search</mat-icon>
                <h2>1. Identificación del Paciente</h2>
              </div>
              <button mat-stroked-button color="primary" (click)="openNewPatientModal()">
                <mat-icon>person_add</mat-icon> Registrar Nuevo
              </button>
            </div>

            <!-- Buscador de Pacientes en Vivo -->
            <div class="patient-search-row">
              <mat-form-field appearance="outline" class="full-width" subscriptSizing="dynamic">
                <mat-label>Buscar paciente por nombre, código o DPI</mat-label>
                <input matInput [formControl]="patientSearchControl" placeholder="Escriba para buscar..." />
                <mat-icon matPrefix>search</mat-icon>
              </mat-form-field>

              @if (isSearchingPatients()) {
                <mat-progress-spinner diameter="20" mode="indeterminate" class="spinner-inline"></mat-progress-spinner>
              }
            </div>

            <!-- Lista desplegable de resultados de búsqueda rápida -->
            @if (patientSearchResults().length > 0 && !selectedPatient()) {
              <div class="patient-results-dropdown">
                @for (p of patientSearchResults(); track p.id) {
                  <div class="patient-search-item" (click)="selectPatient(p)">
                    <div class="p-info">
                      <span class="p-name">{{ p.last_names }}, {{ p.first_names }}</span>
                      <span class="p-meta">Código: {{ p.code }} | DPI: {{ p.identification_document || 'S/D' }} | {{ p.age }} años</span>
                    </div>
                    <span class="gender-mini-tag" [ngClass]="p.gender.toLowerCase()">
                      {{ p.gender === 'M' ? 'Masculino' : 'Femenino' }}
                    </span>
                  </div>
                }
              </div>
            }

            <!-- Ficha del Paciente Seleccionado -->
            @if (selectedPatient()) {
              <div class="selected-patient-box">
                <div class="patient-avatar" [ngClass]="selectedPatient()!.gender === 'M' ? 'male' : 'female'">
                  <mat-icon>{{ selectedPatient()!.gender === 'M' ? 'male' : 'female' }}</mat-icon>
                </div>
                <div class="patient-details">
                  <div class="p-header-line">
                    <span class="patient-name">{{ selectedPatient()!.last_names }}, {{ selectedPatient()!.first_names }}</span>
                    <button mat-icon-button (click)="clearSelectedPatient()" matTooltip="Cambiar paciente" color="warn">
                      <mat-icon>close</mat-icon>
                    </button>
                  </div>
                  <div class="patient-tags">
                    <span class="meta-pill"><mat-icon>tag</mat-icon> {{ selectedPatient()!.code }}</span>
                    <span class="meta-pill"><mat-icon>cake</mat-icon> {{ selectedPatient()!.age }} años</span>
                    <span class="meta-pill"><mat-icon>wc</mat-icon> {{ selectedPatient()!.gender === 'M' ? 'Masculino' : 'Femenino' }}</span>
                    @if (selectedPatient()!.phone) {
                      <span class="meta-pill"><mat-icon>phone</mat-icon> {{ selectedPatient()!.phone }}</span>
                    }
                  </div>
                </div>
              </div>

              <!-- Alerta si tiene saldo pendiente previo -->
              @if (patientFinancial() && patientFinancial()!.totalBalanceDue > 0) {
                <div class="alert-pending-balance">
                  <mat-icon>warning</mat-icon>
                  <span>El paciente cuenta con un saldo pendiente acumulado de <strong>Q{{ patientFinancial()!.totalBalanceDue | number:'1.2-2' }}</strong> de visitas anteriores.</span>
                </div>
              }
            } @else {
              <div class="no-patient-selected-hint">
                <mat-icon>info</mat-icon>
                <span>Seleccione o registre un paciente para filtrar los estudios compatibles con su sexo biológico.</span>
              </div>
            }
          </mat-card>

          <!-- 2. CATÁLOGO DE PERFILES Y ESTUDIOS COMPATIBLES -->
          <mat-card class="section-card medical-card">
            <div class="card-title-row">
              <div class="title-with-icon">
                <mat-icon color="primary">medication_liquid</mat-icon>
                <h2>2. Catálogo Clínico Compatible</h2>
              </div>
              <div class="catalog-search">
                <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search-mini">
                  <mat-label>Filtrar pruebas...</mat-label>
                  <input matInput [formControl]="catalogSearchControl" placeholder="Buscar prueba..." />
                  <mat-icon matPrefix>filter_list</mat-icon>
                </mat-form-field>
              </div>
            </div>

            <!-- Pestañas: Perfiles Clínicos vs Estudios Individuales -->
            <mat-tab-group animationDuration="200ms" class="catalog-tabs">
              <!-- PESTAÑA PERFILES CLÍNICOS -->
              <mat-tab>
                <ng-template mat-tab-label>
                  <mat-icon class="tab-icon">auto_awesome_motion</mat-icon>
                  Perfiles Clínicos ({{ filteredProfiles().length }})
                </ng-template>

                <div class="catalog-items-grid">
                  @for (profile of filteredProfiles(); track profile.id) {
                    <div class="catalog-item-card" [class.is-in-cart]="isItemInCart('PROFILE', profile.id)">
                      <div class="item-top">
                        <span class="item-code">{{ profile.code }}</span>
                        <span class="mode-pill" [ngClass]="profile.pricing_mode === 'SPECIAL_PRICE' ? 'special' : 'auto'">
                          {{ profile.pricing_mode === 'SPECIAL_PRICE' ? 'Precio Especial' : 'Suma Auto' }}
                        </span>
                      </div>
                      <h4 class="item-name">{{ profile.name }}</h4>
                      <p class="item-desc">{{ profile.description || 'Paquete multianálisis.' }}</p>

                      <!-- Estudios incluidos -->
                      <div class="included-studies-chips">
                        <span class="studies-badge">{{ profile.studies?.length || 0 }} pruebas incluidas</span>
                      </div>

                      <div class="item-bottom">
                        <div class="price-box">
                          <span class="item-price">Q{{ profile.calculated_price | number:'1.2-2' }}</span>
                        </div>
                        <button 
                          mat-flat-button 
                          color="primary" 
                          (click)="addProfileToCart(profile)"
                          [disabled]="isItemInCart('PROFILE', profile.id) || !selectedPatient()">
                          <mat-icon>{{ isItemInCart('PROFILE', profile.id) ? 'check' : 'add' }}</mat-icon>
                          {{ isItemInCart('PROFILE', profile.id) ? 'Agregado' : 'Agregar' }}
                        </button>
                      </div>
                    </div>
                  }
                  @if (filteredProfiles().length === 0) {
                    <div class="empty-catalog-msg">
                      <span>No hay perfiles disponibles con los filtros actuales.</span>
                    </div>
                  }
                </div>
              </mat-tab>

              <!-- PESTAÑA ESTUDIOS INDIVIDUALES -->
              <mat-tab>
                <ng-template mat-tab-label>
                  <mat-icon class="tab-icon">science</mat-icon>
                  Estudios Individuales ({{ filteredStudies().length }})
                </ng-template>

                <div class="catalog-items-grid">
                  @for (study of filteredStudies(); track study.id) {
                    <div class="catalog-item-card" [class.is-in-cart]="isItemInCart('STUDY', study.id)">
                      <div class="item-top">
                        <span class="item-code">{{ study.code }}</span>
                        <span class="sample-tag">{{ study.sample_type }}</span>
                      </div>
                      <h4 class="item-name">{{ study.name }}</h4>
                      @if (study.preparation_instructions) {
                        <p class="item-desc prep"><mat-icon>info</mat-icon> {{ study.preparation_instructions }}</p>
                      } @else {
                        <p class="item-desc">{{ study.category?.name || 'Laboratorio Clínico' }}</p>
                      }

                      <div class="item-bottom">
                        <div class="price-box">
                          <span class="item-price">Q{{ study.individual_price | number:'1.2-2' }}</span>
                        </div>
                        <button 
                          mat-flat-button 
                          color="primary" 
                          (click)="addStudyToCart(study)"
                          [disabled]="isItemInCart('STUDY', study.id) || !selectedPatient()">
                          <mat-icon>{{ isItemInCart('STUDY', study.id) ? 'check' : 'add' }}</mat-icon>
                          {{ isItemInCart('STUDY', study.id) ? 'Agregado' : 'Agregar' }}
                        </button>
                      </div>
                    </div>
                  }
                  @if (filteredStudies().length === 0) {
                    <div class="empty-catalog-msg">
                      <span>No hay estudios disponibles con los filtros actuales.</span>
                    </div>
                  }
                </div>
              </mat-tab>
            </mat-tab-group>
          </mat-card>
        </div>

        <!-- ===================================================================
             COLUMNA DERECHA: CARRITO DE LA ORDEN Y LIQUIDACIÓN FINANCIERA
             =================================================================== -->
        <div class="order-summary-column">
          <mat-card class="cart-card medical-card">
            <div class="card-title-row">
              <div class="title-with-icon">
                <mat-icon color="primary">receipt</mat-icon>
                <h2>3. Detalle de la Orden</h2>
              </div>
              <span class="items-badge">{{ cartItems().length }} conceptos</span>
            </div>

            <!-- Listado de Items en la Orden y Captura Rápida de Resultados -->
            <div class="cart-items-container">
              @for (item of cartItems(); track item.id; let i = $index) {
                <div class="cart-item-card">
                  <!-- Cabecera del Item -->
                  <div class="item-header-row">
                    <div class="item-main-info">
                      <div class="item-heading">
                        <span class="item-type-tag" [ngClass]="item.item_type.toLowerCase()">
                          {{ item.item_type === 'PROFILE' ? 'Perfil' : 'Estudio' }}
                        </span>
                        <strong class="item-title">{{ item.name }}</strong>
                      </div>
                      <span class="item-code-text">{{ item.code }}</span>
                    </div>

                    <div class="item-price-actions">
                      <span class="item-price-tag">Q{{ item.total | number:'1.2-2' }}</span>
                      <button mat-icon-button color="warn" (click)="removeItemFromCart(i)" matTooltip="Eliminar de la orden">
                        <mat-icon>delete_outline</mat-icon>
                      </button>
                    </div>
                  </div>

                  <!-- Captura de Cantidad / Resultado por Estudio -->
                  <div class="item-studies-capture-area">
                    @for (studyInfo of item.studies; track studyInfo.studyId) {
                      <div class="study-capture-block" [class.is-in-profile]="item.item_type === 'PROFILE'">
                        @if (item.item_type === 'PROFILE') {
                          <div class="profile-substudy-header">
                            <mat-icon class="substudy-icon">science</mat-icon>
                            <span class="substudy-name">{{ studyInfo.studyName }}</span>
                            <span class="substudy-code">({{ studyInfo.studyCode }})</span>
                          </div>
                        }

                        @if (studyInfo.parameters.length > 0) {
                          <div class="parameters-capture-list">
                            @for (param of studyInfo.parameters; track param.id) {
                              @let interp = getParamInterpretation(studyInfo.studyId, param);
                              <div class="param-entry-box">
                                <div class="param-top-meta">
                                  <div class="param-name-group">
                                    <span class="param-name">{{ param.name }}</span>
                                    <span class="param-demographic-pill">{{ interp.groupName }}</span>
                                  </div>
                                  <span class="param-range-label">
                                    Rango habitual: <strong>{{ interp.rangeText }}</strong>
                                  </span>
                                </div>

                                <div class="param-input-bar">
                                  <div class="input-measure-field">
                                    <input
                                      type="number"
                                      step="0.01"
                                      class="measure-input-control"
                                      [placeholder]="'Cantidad (' + (param.unit || '') + ')'"
                                      [value]="getParamValue(studyInfo.studyId, param.id)"
                                      (input)="onParamInput(studyInfo.studyId, param, $event)"
                                    />
                                    <span class="measure-unit-tag">{{ param.unit }}</span>
                                  </div>

                                  <!-- Indicador de Alerta y Nivel -->
                                  <span class="eval-indicator-pill" [ngClass]="getBadgeClass(interp.indicator)">
                                    <mat-icon class="eval-icon">{{ getBadgeIcon(interp.indicator) }}</mat-icon>
                                    <span>{{ interp.label }}</span>
                                  </span>
                                </div>

                                <!-- Escala de Referencia -->
                                <div class="reference-scale-bar">
                                  <span class="scale-point low" title="Nivel bajo / Hipouricemia">
                                    <mat-icon>arrow_downward</mat-icon>
                                    Bajo: ≤ {{ interp.lowThreshold ?? '2.0' }}
                                  </span>
                                  <span class="scale-point normal" title="Rango habitual de referencia">
                                    <mat-icon>check</mat-icon>
                                    Habitual: {{ interp.rangeText }}
                                  </span>
                                  <span class="scale-point high" title="Nivel alto / Hiperuricemia">
                                    <mat-icon>arrow_upward</mat-icon>
                                    Alto: > {{ interp.highThreshold ?? '7.0' }}
                                  </span>
                                </div>
                              </div>
                            }
                          </div>
                        } @else {
                          <div class="empty-param-note">
                            <mat-icon>pending_actions</mat-icon>
                            <span>Estudio sin parámetros analíticos individuales registrados.</span>
                          </div>
                        }
                      </div>
                    }
                  </div>
                </div>
              }
              @if (cartItems().length === 0) {
                <div class="empty-cart-state">
                  <mat-icon>shopping_cart</mat-icon>
                  <p>Agregue perfiles o estudios individuales desde el catálogo para iniciar la orden.</p>
                </div>
              }
            </div>

            <mat-divider></mat-divider>

            <!-- Resumen Financiero y Descuento -->
            <div class="billing-summary">
              <!-- Subtotal -->
              <div class="billing-row">
                <span class="billing-label">Subtotal:</span>
                <span class="billing-value">Q{{ cartSubtotal() | number:'1.2-2' }}</span>
              </div>

              <!-- Descuento Global -->
              <div class="discount-row">
                <mat-form-field appearance="outline" class="discount-input" subscriptSizing="dynamic">
                  <mat-label>Descuento Especial</mat-label>
                  <input matInput type="number" min="0" [formControl]="globalDiscountControl" placeholder="0.00" />
                  <span matPrefix>Q</span>
                </mat-form-field>
                <span class="discount-display">-Q{{ globalDiscount() | number:'1.2-2' }}</span>
              </div>

              <mat-divider></mat-divider>

              <!-- Total General -->
              <div class="billing-row grand-total">
                <span class="billing-label">TOTAL GENERAL:</span>
                <span class="billing-value total-color">Q{{ grandTotal() | number:'1.2-2' }}</span>
              </div>
            </div>

            <!-- Sección de Pago Inicial / Abono en Recepción -->
            <div class="initial-payment-box">
              <span class="payment-box-title">
                <mat-icon>payments</mat-icon> Abono Inicial en Recepción
              </span>

              <div class="payment-fields-row">
                <mat-form-field appearance="outline" class="col-pay-amount" subscriptSizing="dynamic">
                  <mat-label>Monto a Abonar</mat-label>
                  <input matInput type="number" min="0" [max]="grandTotal()" [formControl]="initialPaymentAmountControl" placeholder="0.00" />
                  <span matPrefix>Q</span>
                </mat-form-field>

                <mat-form-field appearance="outline" class="col-pay-method" subscriptSizing="dynamic">
                  <mat-label>Método de Pago</mat-label>
                  <mat-select [formControl]="initialPaymentMethodControl">
                    <mat-option value="EFECTIVO">Efectivo</mat-option>
                    <mat-option value="TRANSFERENCIA">Transferencia</mat-option>
                    <mat-option value="TARJETA">Tarjeta</mat-option>
                    <mat-option value="OTROS">Otros</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>

              <!-- Referencia de pago (si aplica) -->
              @if (initialPaymentMethodControl.value !== 'EFECTIVO') {
                <mat-form-field appearance="outline" class="full-width mt-2" subscriptSizing="dynamic">
                  <mat-label>No. de Boleta / Referencia / Voucher</mat-label>
                  <input matInput [formControl]="initialPaymentRefControl" placeholder="Ej: 8945124" />
                </mat-form-field>
              }

              <!-- Cálculo del Saldo Pendiente -->
              <div class="balance-display-row">
                <span>Saldo que quedará pendiente:</span>
                <strong [ngClass]="balanceDue() > 0 ? 'text-warn' : 'text-success'">
                  Q{{ balanceDue() | number:'1.2-2' }}
                </strong>
              </div>
            </div>

            <!-- Observaciones / Indicaciones Médicas -->
            <mat-form-field appearance="outline" class="full-width notes-field">
              <mat-label>Observaciones / Médico remitente</mat-label>
              <textarea matInput [formControl]="orderNotesControl" rows="2" placeholder="Médico tratante, ayuno, sospecha diagnóstica..."></textarea>
            </mat-form-field>

            <!-- Botón Principal: Generar Orden -->
            <button 
              mat-flat-button 
              color="primary" 
              class="generate-order-button"
              (click)="submitOrder()"
              [disabled]="!canSubmit() || isCreatingOrder()">
              @if (isCreatingOrder()) {
                <mat-progress-spinner diameter="20" mode="indeterminate" class="spinner-btn"></mat-progress-spinner>
                <span>Generando Orden Transaccional...</span>
              } @else {
                <ng-container>
                  <mat-icon>check_circle</mat-icon>
                  <span>Registrar Ingreso y Generar Orden</span>
                </ng-container>
              }
            </button>
          </mat-card>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .order-create-page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .page-header {
      .back-link {
        color: var(--biolab-text-muted);
        margin-bottom: 0.25rem;
      }
      .page-title {
        font-size: 1.5rem;
        font-weight: 700;
        margin: 0;
      }
      .page-subtitle {
        font-size: 0.85rem;
        color: var(--biolab-text-muted);
        margin: 0.15rem 0 0;
      }
    }

    .main-layout-grid {
      display: grid;
      grid-template-columns: 1fr 500px;
      gap: 1.25rem;
      align-items: start;

      @media (max-width: 1180px) {
        grid-template-columns: 1fr;
      }
    }

    .catalog-column {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .section-card {
      padding: 1.25rem !important;

      .card-title-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
        flex-wrap: wrap;
        gap: 0.5rem;

        .title-with-icon {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          h2 {
            font-size: 1.15rem;
            font-weight: 700;
            margin: 0;
          }
        }
      }
    }

    .patient-search-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      position: relative;
    }

    .patient-results-dropdown {
      background: #ffffff;
      border: 1px solid var(--biolab-border);
      border-radius: 8px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
      max-height: 220px;
      overflow-y: auto;
      margin-top: 0.25rem;

      .patient-search-item {
        padding: 0.65rem 1rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
        border-bottom: 1px solid #f1f5f9;
        transition: background-color 0.15s ease;

        &:hover {
          background-color: #f0f9ff;
        }

        .p-info {
          display: flex;
          flex-direction: column;
          .p-name {
            font-weight: 600;
            color: var(--biolab-text-main);
          }
          .p-meta {
            font-size: 0.75rem;
            color: var(--biolab-text-muted);
          }
        }

        .gender-mini-tag {
          font-size: 0.7rem;
          font-weight: 600;
          padding: 0.15rem 0.45rem;
          border-radius: 4px;
          &.masculino { background: #e0f2fe; color: #0369a1; }
          &.femenino { background: #fce7f3; color: #db2777; }
        }
      }
    }

    .selected-patient-box {
      background-color: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 0.85rem 1rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-top: 0.5rem;

      .patient-avatar {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;

        mat-icon {
          font-size: 28px;
          width: 28px;
          height: 28px;
        }

        &.male { background: #e0f2fe; color: #0284c7; }
        &.female { background: #fce7f3; color: #db2777; }
      }

      .patient-details {
        flex: 1;

        .p-header-line {
          display: flex;
          justify-content: space-between;
          align-items: center;

          .patient-name {
            font-size: 1.05rem;
            font-weight: 700;
            color: var(--biolab-text-main);
          }
        }

        .patient-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
          margin-top: 0.25rem;

          .meta-pill {
            display: inline-flex;
            align-items: center;
            gap: 0.2rem;
            font-size: 0.75rem;
            color: #475569;
            background: #ffffff;
            padding: 0.15rem 0.45rem;
            border-radius: 4px;
            border: 1px solid #e2e8f0;

            mat-icon {
              font-size: 14px;
              width: 14px;
              height: 14px;
            }
          }
        }
      }
    }

    .alert-pending-balance {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background-color: #fef2f2;
      color: #991b1b;
      padding: 0.6rem 0.85rem;
      border-radius: 6px;
      font-size: 0.8rem;
      margin-top: 0.5rem;
      border: 1px solid #fecaca;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }

    .no-patient-selected-hint {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1rem;
      background-color: #f1f5f9;
      color: #64748b;
      border-radius: 6px;
      font-size: 0.8rem;
      margin-top: 0.5rem;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }

    .catalog-tabs {
      .tab-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
        margin-right: 0.35rem;
      }
    }

    .catalog-items-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 0.85rem;
      padding: 1rem 0 0.5rem;
      max-height: 480px;
      overflow-y: auto;
    }

    .catalog-item-card {
      background: #ffffff;
      border: 1px solid var(--biolab-border);
      border-radius: 8px;
      padding: 0.85rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      transition: all 0.15s ease;

      &:hover {
        border-color: #0284c7;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
      }

      &.is-in-cart {
        background-color: #f0fdf4;
        border-color: #86efac;
      }

      .item-top {
        display: flex;
        justify-content: space-between;
        align-items: center;

        .item-code {
          font-family: monospace;
          font-size: 0.75rem;
          font-weight: 700;
          color: #0284c7;
        }

        .mode-pill, .sample-tag {
          font-size: 0.65rem;
          font-weight: 700;
          text-transform: uppercase;
          padding: 0.1rem 0.4rem;
          border-radius: 4px;

          &.special { background: #fef3c7; color: #92400e; }
          &.auto { background: #e0f2fe; color: #0369a1; }
        }
        .sample-tag {
          background: #f1f5f9;
          color: #475569;
        }
      }

      .item-name {
        font-size: 0.95rem;
        font-weight: 700;
        margin: 0;
        color: var(--biolab-text-main);
      }

      .item-desc {
        font-size: 0.75rem;
        color: var(--biolab-text-muted);
        margin: 0;
        min-height: 2em;
        line-height: 1.3;

        &.prep {
          color: #d97706;
          display: flex;
          align-items: center;
          gap: 0.2rem;
          mat-icon { font-size: 13px; width: 13px; height: 13px; }
        }
      }

      .included-studies-chips {
        .studies-badge {
          font-size: 0.7rem;
          color: #0369a1;
          background: #e0f2fe;
          padding: 0.1rem 0.35rem;
          border-radius: 4px;
          font-weight: 600;
        }
      }

      .item-bottom {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 0.5rem;
        padding-top: 0.5rem;
        border-top: 1px dashed var(--biolab-border);

        .item-price {
          font-size: 1.1rem;
          font-weight: 800;
          color: #047857;
        }

        button {
          height: 32px;
          font-size: 0.75rem;
        }
      }
    }

    .empty-catalog-msg {
      grid-column: 1 / -1;
      text-align: center;
      padding: 2rem;
      color: var(--biolab-text-muted);
      font-style: italic;
    }

    /* CARRITO / ORDEN */
    .cart-card {
      padding: 1.25rem !important;

      .items-badge {
        font-size: 0.75rem;
        font-weight: 700;
        background: #e0f2fe;
        color: #0284c7;
        padding: 0.15rem 0.5rem;
        border-radius: 9999px;
      }

      .cart-items-container {
        max-height: 460px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
        padding: 0.5rem 0;

        .cart-item-card {
          background: #ffffff;
          border: 1.5px solid #e2e8f0;
          border-radius: 8px;
          overflow: hidden;
          transition: all 0.2s ease;

          &:hover {
            border-color: #cbd5e1;
          }

          .item-header-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0.6rem 0.8rem;
            background: #f8fafc;
            border-bottom: 1px solid #e2e8f0;

            .item-main-info {
              display: flex;
              flex-direction: column;

              .item-heading {
                display: flex;
                align-items: center;
                gap: 0.35rem;

                .item-title {
                  font-size: 0.9rem;
                  color: var(--biolab-text-main);
                }
              }

              .item-code-text {
                font-size: 0.7rem;
                color: #0284c7;
                font-family: monospace;
                font-weight: 600;
              }
            }

            .item-type-tag {
              font-size: 0.65rem;
              font-weight: 700;
              padding: 0.05rem 0.35rem;
              border-radius: 4px;
              text-transform: uppercase;
              &.profile { background: #ede9fe; color: #6d28d9; }
              &.study { background: #e0f2fe; color: #0369a1; }
            }

            .item-price-actions {
              display: flex;
              align-items: center;
              gap: 0.35rem;

              .item-price-tag {
                font-size: 0.95rem;
                font-weight: 700;
                color: #047857;
              }
            }
          }

          .item-studies-capture-area {
            padding: 0.6rem 0.75rem;
            display: flex;
            flex-direction: column;
            gap: 0.45rem;
            background: #ffffff;
          }

          .study-capture-block {
            &.is-in-profile {
              border-left: 3px solid #0284c7;
              padding-left: 0.6rem;
              margin-bottom: 0.35rem;
            }

            .profile-substudy-header {
              display: flex;
              align-items: center;
              gap: 0.35rem;
              margin-bottom: 0.35rem;

              .substudy-icon {
                font-size: 15px;
                width: 15px;
                height: 15px;
                color: #0284c7;
              }

              .substudy-name {
                font-size: 0.8rem;
                font-weight: 700;
                color: var(--biolab-text-main);
              }

              .substudy-code {
                font-size: 0.685rem;
                font-family: monospace;
                color: var(--biolab-text-muted);
              }
            }
          }

          .param-entry-box {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 0.5rem 0.65rem;
            display: flex;
            flex-direction: column;
            gap: 0.35rem;

            .param-top-meta {
              display: flex;
              justify-content: space-between;
              align-items: baseline;
              flex-wrap: wrap;
              gap: 0.25rem;

              .param-name-group {
                display: flex;
                align-items: center;
                gap: 0.35rem;

                .param-name {
                  font-size: 0.825rem;
                  font-weight: 700;
                  color: var(--biolab-text-main);
                }

                .param-demographic-pill {
                  font-size: 0.65rem;
                  font-weight: 600;
                  background: #e0f2fe;
                  color: #0369a1;
                  padding: 0.05rem 0.35rem;
                  border-radius: 4px;
                }
              }

              .param-range-label {
                font-size: 0.725rem;
                color: #475569;
              }
            }

            .param-input-bar {
              display: flex;
              align-items: center;
              gap: 0.45rem;

              .input-measure-field {
                display: flex;
                align-items: center;
                background: #ffffff;
                border: 1.5px solid #cbd5e1;
                border-radius: 6px;
                overflow: hidden;
                flex: 1 1 150px;
                height: 35px;
                transition: border-color 0.2s;

                &:focus-within {
                  border-color: #0284c7;
                  box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.15);
                }

                .measure-input-control {
                  width: 100%;
                  height: 100%;
                  border: none;
                  outline: none;
                  padding: 0 0.5rem;
                  font-size: 0.875rem;
                  font-weight: 700;
                  color: var(--biolab-text-main);
                }

                .measure-unit-tag {
                  padding: 0 0.45rem;
                  background: #f1f5f9;
                  color: #475569;
                  font-size: 0.725rem;
                  font-weight: 600;
                  height: 100%;
                  display: flex;
                  align-items: center;
                  border-left: 1px solid #e2e8f0;
                  white-space: nowrap;
                }
              }

              .eval-indicator-pill {
                display: inline-flex;
                align-items: center;
                gap: 0.25rem;
                padding: 0.2rem 0.5rem;
                border-radius: 6px;
                font-size: 0.725rem;
                font-weight: 700;
                white-space: nowrap;
                flex-shrink: 0;

                .eval-icon {
                  font-size: 14px;
                  width: 14px;
                  height: 14px;
                }

                &.badge-normal {
                  background: #dcfce7;
                  color: #15803d;
                  border: 1px solid #bbf7d0;
                }

                &.badge-alto {
                  background: #fef3c7;
                  color: #b45309;
                  border: 1px solid #fde68a;
                }

                &.badge-bajo {
                  background: #e0f2fe;
                  color: #0369a1;
                  border: 1px solid #bae6fd;
                }

                &.badge-critico {
                  background: #fee2e2;
                  color: #dc2626;
                  border: 1px solid #fecaca;
                }

                &.badge-pending {
                  background: #f1f5f9;
                  color: #64748b;
                  border: 1px solid #e2e8f0;
                }
              }
            }

            .reference-scale-bar {
              display: flex;
              justify-content: space-between;
              align-items: center;
              padding-top: 0.25rem;
              border-top: 1px dashed #e2e8f0;
              font-size: 0.675rem;

              .scale-point {
                display: inline-flex;
                align-items: center;
                gap: 0.15rem;

                mat-icon {
                  font-size: 11px;
                  width: 11px;
                  height: 11px;
                }

                &.low { color: #0369a1; }
                &.normal { color: #15803d; font-weight: 600; }
                &.high { color: #b45309; }
              }
            }
          }

          .empty-param-note {
            display: flex;
            align-items: center;
            gap: 0.35rem;
            font-size: 0.725rem;
            color: var(--biolab-text-muted);
            font-style: italic;
            padding: 0.2rem 0;

            mat-icon {
              font-size: 14px;
              width: 14px;
              height: 14px;
            }
          }
        }

        .empty-cart-state {
          text-align: center;
          padding: 2rem 1rem;
          color: var(--biolab-text-muted);
          mat-icon {
            font-size: 32px;
            width: 32px;
            height: 32px;
            opacity: 0.4;
          }
          p {
            font-size: 0.8rem;
            margin: 0.5rem 0 0;
          }
        }
      }

      .billing-summary {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        padding: 0.75rem 0;

        .billing-row {
          display: flex;
          justify-content: space-between;
          font-size: 0.85rem;
          color: var(--biolab-text-muted);

          &.grand-total {
            font-size: 1.05rem;
            font-weight: 700;
            color: var(--biolab-text-main);
            padding-top: 0.25rem;

            .total-color {
              color: #0284c7;
              font-size: 1.25rem;
            }
          }
        }

        .discount-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;

          .discount-input {
            flex: 1;
            max-width: 220px;
          }
          .discount-display {
            font-weight: 700;
            color: #b91c1c;
            font-size: 0.95rem;
            white-space: nowrap;
          }
        }
      }

      .initial-payment-box {
        background: #f8fafc;
        border: 1px solid var(--biolab-border);
        border-radius: 8px;
        padding: 0.85rem;
        margin: 0.5rem 0 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;

        .payment-box-title {
          font-size: 0.75rem;
          font-weight: 700;
          text-transform: uppercase;
          color: #334155;
          display: flex;
          align-items: center;
          gap: 0.35rem;

          mat-icon {
            font-size: 16px;
            width: 16px;
            height: 16px;
            color: #047857;
          }
        }

        .payment-fields-row {
          display: flex;
          gap: 0.75rem;
          .col-pay-amount { flex: 1; min-width: 140px; }
          .col-pay-method { flex: 1; min-width: 140px; }
        }

        .balance-display-row {
          display: flex;
          justify-content: space-between;
          font-size: 0.825rem;
          padding-top: 0.35rem;
          border-top: 1px dashed var(--biolab-border);

          .text-warn { color: #b91c1c; }
          .text-success { color: #047857; }
        }
      }

      .notes-field {
        width: 100%;
        margin-bottom: 0.5rem;
      }

      .generate-order-button {
        width: 100%;
        height: 50px;
        font-weight: 700;
        font-size: 0.95rem;
        background-color: #0284c7 !important;
        color: #ffffff !important;
        border-radius: 8px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 0.5rem;
        box-shadow: 0 4px 10px rgba(2, 132, 199, 0.25) !important;

        mat-icon {
          color: #ffffff !important;
          font-size: 22px !important;
          width: 22px !important;
          height: 22px !important;
          margin-right: 6px;
        }

        span {
          color: #ffffff !important;
          font-weight: 700 !important;
        }

        &:disabled {
          background-color: #94a3b8 !important;
          color: #f1f5f9 !important;
          box-shadow: none !important;

          mat-icon, span {
            color: #f1f5f9 !important;
          }
        }
      }
    }

    .full-width { width: 100%; }
    .mt-2 { margin-top: 0.5rem; }
  `]
})
export class OrderCreateComponent implements OnInit {
  private patientService = inject(PatientService);
  private studyService = inject(StudyService);
  private orderService = inject(OrderService);
  private resultService = inject(ResultService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  // Estados de Paciente
  readonly selectedPatient = signal<Patient | null>(null);
  readonly patientFinancial = signal<PatientFinancialSummary | null>(null);
  readonly patientSearchControl = new FormControl('');
  readonly patientSearchResults = signal<Patient[]>([]);
  readonly isSearchingPatients = signal<boolean>(false);

  // Catálogo completo y filtrado
  readonly allStudies = signal<Study[]>([]);
  readonly allProfiles = signal<StudyProfile[]>([]);
  readonly catalogSearchControl = new FormControl('');

  // Carrito de la Orden y Valores Ingresados
  readonly cartItems = signal<CartItem[]>([]);
  readonly enteredValues = signal<Map<string, any>>(new Map());
  readonly globalDiscountControl = new FormControl<number>(0);
  readonly initialPaymentAmountControl = new FormControl<number>(0);
  readonly initialPaymentMethodControl = new FormControl<PaymentMethod>('EFECTIVO');
  readonly initialPaymentRefControl = new FormControl<string>('');
  readonly orderNotesControl = new FormControl<string>('');

  readonly isCreatingOrder = signal<boolean>(false);

  // ===========================================================================
  // CÁLCULOS REACTIVOS CON SIGNALS
  // ===========================================================================
  readonly patientAge = computed(() => {
    const p = this.selectedPatient();
    return p ? this.resultService.calculateAge(p.birth_date) : 25;
  });

  readonly cartSubtotal = computed(() => {
    return this.cartItems().reduce((acc, it) => acc + Number(it.total || 0), 0);
  });

  readonly globalDiscount = computed(() => {
    const val = Number(this.globalDiscountControl.value || 0);
    return Math.max(0, val);
  });

  readonly grandTotal = computed(() => {
    const sub = this.cartSubtotal();
    const disc = this.globalDiscount();
    return Math.max(0, sub - disc);
  });

  readonly initialPaymentAmount = computed(() => {
    const val = Number(this.initialPaymentAmountControl.value || 0);
    return Math.min(this.grandTotal(), Math.max(0, val));
  });

  readonly balanceDue = computed(() => {
    return Math.max(0, this.grandTotal() - this.initialPaymentAmount());
  });

  readonly canSubmit = computed(() => {
    return !!this.selectedPatient() && this.cartItems().length > 0;
  });

  // Catálogo filtrado por compatibilidad de sexo del paciente y término de búsqueda
  readonly filteredStudies = computed(() => {
    const patient = this.selectedPatient();
    const search = (this.catalogSearchControl.value || '').trim().toLowerCase();
    let list = this.allStudies();

    // Filtro por sexo del paciente
    if (patient) {
      list = list.filter(s => s.allowed_gender === 'AMBOS' || s.allowed_gender === patient.gender);
    }

    if (search) {
      list = list.filter(s =>
        s.name.toLowerCase().includes(search) ||
        s.code.toLowerCase().includes(search) ||
        s.sample_type.toLowerCase().includes(search)
      );
    }

    return list;
  });

  readonly filteredProfiles = computed(() => {
    const patient = this.selectedPatient();
    const search = (this.catalogSearchControl.value || '').trim().toLowerCase();
    let list = this.allProfiles();

    // Filtro por sexo del paciente
    if (patient) {
      list = list.filter(p => p.allowed_gender === 'AMBOS' || p.allowed_gender === patient.gender);
    }

    if (search) {
      list = list.filter(p =>
        p.name.toLowerCase().includes(search) ||
        p.code.toLowerCase().includes(search)
      );
    }

    return list;
  });

  async ngOnInit(): Promise<void> {
    // 1. Cargar catálogo
    const [studiesRes, profiles] = await Promise.all([
      this.studyService.getStudies({ activeOnly: true, limit: 300 }),
      this.studyService.getProfiles({ activeOnly: true })
    ]);
    this.allStudies.set(studiesRes.data);
    this.allProfiles.set(profiles);

    // 2. Comprobar si vino con un patientId en la query param
    const preselectedPatientId = this.route.snapshot.queryParams['patientId'];
    if (preselectedPatientId) {
      const pRes = await this.patientService.getPatientById(preselectedPatientId);
      if (pRes.data) {
        this.selectPatient(pRes.data);
      }
    }

    // 3. Listener con debounce para búsqueda de pacientes
    this.patientSearchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(val => {
        if (val && val.trim().length >= 2) {
          this.searchPatients(val.trim());
        } else {
          this.patientSearchResults.set([]);
        }
      });
  }

  async searchPatients(term: string): Promise<void> {
    this.isSearchingPatients.set(true);
    const res = await this.patientService.getPatients({
      search: term,
      activeOnly: true,
      limit: 6
    });
    this.isSearchingPatients.set(false);
    this.patientSearchResults.set(res.data);
  }

  async selectPatient(p: Patient): Promise<void> {
    this.selectedPatient.set(p);
    this.patientSearchResults.set([]);
    this.patientSearchControl.setValue('', { emitEvent: false });

    // Cargar resumen financiero previo
    const fin = await this.patientService.getPatientFinancialSummary(p.id);
    this.patientFinancial.set(fin);

    // Sanear el carrito si había items no compatibles con el sexo del nuevo paciente
    const sanitizedCart = this.cartItems().filter(item => {
      if (item.item_type === 'STUDY') {
        const study = this.allStudies().find(s => s.id === item.id);
        return study?.allowed_gender === 'AMBOS' || study?.allowed_gender === p.gender;
      } else {
        const profile = this.allProfiles().find(pr => pr.id === item.id);
        return profile?.allowed_gender === 'AMBOS' || profile?.allowed_gender === p.gender;
      }
    });

    if (sanitizedCart.length !== this.cartItems().length) {
      this.cartItems.set(sanitizedCart);
      this.snackBar.open('Se removieron ítems del carrito incompatibles con el sexo del paciente.', 'Entendido', { duration: 3500 });
    }
  }

  clearSelectedPatient(): void {
    this.selectedPatient.set(null);
    this.patientFinancial.set(null);
    this.cartItems.set([]);
    this.enteredValues.set(new Map());
  }

  openNewPatientModal(): void {
    const dialogRef = this.dialog.open(PatientFormDialogComponent, {
      width: '680px',
      data: {}
    });

    dialogRef.afterClosed().subscribe((newP: Patient | null) => {
      if (newP) {
        this.selectPatient(newP);
        this.snackBar.open(`Paciente ${newP.first_names} ${newP.last_names} seleccionado.`, 'Cerrar', { duration: 3000 });
      }
    });
  }

  isItemInCart(type: 'STUDY' | 'PROFILE', id: string): boolean {
    return this.cartItems().some(it => it.item_type === type && it.id === id);
  }

  addStudyToCart(study: Study): void {
    if (this.isItemInCart('STUDY', study.id)) return;

    const newItem: CartItem = {
      item_type: 'STUDY',
      id: study.id,
      name: study.name,
      code: study.code,
      price: Number(study.individual_price),
      discount: 0,
      total: Number(study.individual_price),
      sample_type: study.sample_type,
      studies: [
        {
          studyId: study.id,
          studyName: study.name,
          studyCode: study.code,
          sampleType: study.sample_type,
          parameters: (study.parameters || []) as CartStudyParam[]
        }
      ]
    };

    this.cartItems.update(items => [...items, newItem]);
  }

  addProfileToCart(profile: StudyProfile): void {
    if (this.isItemInCart('PROFILE', profile.id)) return;

    const chargedPrice = Number(profile.calculated_price || profile.special_price || 0);

    const studiesInfo: CartStudyInfo[] = (profile.studies || []).map(s => ({
      studyId: s.id,
      studyName: s.name,
      studyCode: s.code,
      sampleType: s.sample_type,
      parameters: (s.parameters || []) as CartStudyParam[]
    }));

    const newItem: CartItem = {
      item_type: 'PROFILE',
      id: profile.id,
      name: profile.name,
      code: profile.code,
      price: chargedPrice,
      discount: 0,
      total: chargedPrice,
      studiesCount: profile.studies?.length || 0,
      studies: studiesInfo
    };

    this.cartItems.update(items => [...items, newItem]);
  }

  removeItemFromCart(index: number): void {
    const itemToRemove = this.cartItems()[index];
    if (itemToRemove) {
      const newMap = new Map(this.enteredValues());
      for (const st of itemToRemove.studies) {
        for (const pr of st.parameters) {
          newMap.delete(`${st.studyId}_${pr.id}`);
        }
      }
      this.enteredValues.set(newMap);
    }
    this.cartItems.update(items => items.filter((_, i) => i !== index));
  }

  onParamInput(studyId: string, param: CartStudyParam, event: any): void {
    const rawVal = event.target.value;
    const newMap = new Map(this.enteredValues());
    const key = `${studyId}_${param.id}`;
    if (rawVal === '' || rawVal === null || rawVal === undefined) {
      newMap.delete(key);
    } else {
      newMap.set(key, rawVal);
    }
    this.enteredValues.set(newMap);
  }

  getParamValue(studyId: string, paramId: string): any {
    return this.enteredValues().get(`${studyId}_${paramId}`) ?? '';
  }

  getParamInterpretation(studyId: string, param: CartStudyParam) {
    const patient = this.selectedPatient();
    const age = this.patientAge();
    const gender = patient?.gender || 'AMBOS';
    const matchedRange = this.resultService.matchReferenceRange(param as any, age, gender);
    const val = this.getParamValue(studyId, param.id);
    return this.resultService.getInterpretationInfo(val, param as any, matchedRange, age, gender);
  }

  getBadgeClass(indicator: ResultIndicator): string {
    switch (indicator) {
      case 'NORMAL': return 'badge-normal';
      case 'ALTO': return 'badge-alto';
      case 'BAJO': return 'badge-bajo';
      case 'CRITICO': return 'badge-critico';
      default: return 'badge-pending';
    }
  }

  getBadgeIcon(indicator: ResultIndicator): string {
    switch (indicator) {
      case 'NORMAL': return 'check_circle';
      case 'ALTO': return 'arrow_upward';
      case 'BAJO': return 'arrow_downward';
      case 'CRITICO': return 'warning';
      default: return 'hourglass_empty';
    }
  }

  findParameter(studyId: string, paramId: string): CartStudyParam | null {
    for (const item of this.cartItems()) {
      for (const st of item.studies) {
        if (st.studyId === studyId) {
          const found = st.parameters.find(p => p.id === paramId);
          if (found) return found;
        }
      }
    }
    return null;
  }

  async submitOrder(): Promise<void> {
    const patient = this.selectedPatient();
    if (!patient || this.cartItems().length === 0) return;

    this.isCreatingOrder.set(true);

    const payload: CreateOrderPayload = {
      patient_id: patient.id,
      discount: this.globalDiscount(),
      notes: this.orderNotesControl.value || undefined,
      items: this.cartItems().map(it => ({
        item_type: it.item_type,
        id: it.id,
        custom_discount: it.discount || 0
      }))
    };

    const initialPayAmount = this.initialPaymentAmount();
    const initialPay = initialPayAmount > 0 ? {
      amount: initialPayAmount,
      payment_method: this.initialPaymentMethodControl.value || 'EFECTIVO',
      reference_code: this.initialPaymentRefControl.value || undefined,
      notes: 'Abono inicial en recepción'
    } : undefined;

    const result = await this.orderService.createOrder(payload, initialPay);

    if (result.success && result.data) {
      // Guardar resultados / cantidades ingresadas para cada estudio de la orden
      const tests = result.data.tests || [];
      for (const test of tests) {
        const valuesForTest: any[] = [];

        for (const [key, rawVal] of this.enteredValues().entries()) {
          if (key.startsWith(test.study_id + '_') && rawVal !== '' && rawVal !== null && rawVal !== undefined) {
            const paramId = key.substring(test.study_id.length + 1);
            const param = this.findParameter(test.study_id, paramId);
            const numVal = Number(rawVal);
            const interp = param ? this.resultService.getInterpretationInfo(
              numVal,
              param as any,
              null,
              this.patientAge(),
              patient.gender
            ) : null;

            valuesForTest.push({
              parameter_id: paramId,
              numeric_value: !isNaN(numVal) ? numVal : null,
              text_value: isNaN(numVal) ? String(rawVal) : null,
              indicator: interp?.indicator || 'NORMAL',
              notes: interp ? interp.label : null
            });
          }
        }

        if (valuesForTest.length > 0) {
          try {
            await this.resultService.saveResult({
              order_test_id: test.id,
              status: 'COMPLETADO',
              technician_notes: 'Resultado capturado durante recepción/generación de orden',
              values: valuesForTest
            });
          } catch (resErr) {
            console.warn('Error guardando resultado preliminar para test:', test.id, resErr);
          }
        }
      }

      this.isCreatingOrder.set(false);

      // Abrir modal de éxito y descarga/impresión inmediata de PDF
      const dialogRef = this.dialog.open(OrderSuccessDialogComponent, {
        width: '520px',
        disableClose: true,
        data: { order: result.data }
      });

      dialogRef.afterClosed().subscribe((action: string) => {
        if (action === 'new') {
          // Limpiar para nueva orden
          this.cartItems.set([]);
          this.enteredValues.set(new Map());
          this.globalDiscountControl.setValue(0);
          this.initialPaymentAmountControl.setValue(0);
          this.orderNotesControl.setValue('');
        } else if (action === 'view') {
          this.router.navigate(['/orders', result.data!.id]);
        }
      });
    } else {
      this.isCreatingOrder.set(false);
      this.snackBar.open(`Error creando orden: ${result.error}`, 'Cerrar', { duration: 5000 });
    }
  }
}
