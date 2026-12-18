import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { StudyService } from '../../../core/services/study.service';
import { Study, StudyCategory, StudyProfile } from '../../../core/models';

export interface QuotationItem {
  key: string; // 'STUDY_<id>' | 'PROFILE_<id>'
  type: 'STUDY' | 'PROFILE';
  id: string;
  code: string;
  name: string;
  price: number;
  recommendation: string;
}

@Component({
  selector: 'app-quotation-builder',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ],
  template: `
    <div class="quotations-page">
      <!-- Encabezado de Página -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Cotizaciones por WhatsApp</h1>
          <p class="page-subtitle">
            Seleccione los exámenes o perfiles a cotizar para generar automáticamente el presupuesto con costos y recomendaciones para el paciente
          </p>
        </div>
        @if (selectedItems().length > 0) {
          <button mat-stroked-button color="warn" (click)="clearQuotation()">
            <span class="btn-inline">
              <mat-icon>restart_alt</mat-icon>
              <span>Limpiar Cotización</span>
            </span>
          </button>
        }
      </div>

      <div class="quotation-layout">
        <!-- ===============================================================
             COLUMNA IZQUIERDA: CATÁLOGO DE EXÁMENES Y PERFILES
             =============================================================== -->
        <mat-card class="catalog-card">
          <div class="section-header">
            <div class="title-wrap">
              <div class="icon-badge blue">
                <mat-icon>science</mat-icon>
              </div>
              <div>
                <h3>1. Seleccionar Exámenes a Realizar</h3>
                <p>Haga clic en los estudios o perfiles para agregarlos o quitarlos de la cotización</p>
              </div>
            </div>
            <span class="selected-counter">{{ selectedItems().length }} seleccionados</span>
          </div>

          <!-- Filtros de búsqueda con etiquetas explícitas -->
          <div class="filters-grid">
            <div class="field-group search-col">
              <label class="explicit-label">Buscar Examen o Perfil</label>
              <mat-form-field appearance="outline" subscriptSizing="dynamic" class="w-full">
                <mat-icon matPrefix>search</mat-icon>
                <input
                  matInput
                  [ngModel]="searchTerm()"
                  (ngModelChange)="searchTerm.set($event)"
                  placeholder="Ej. Ácido Úrico, Colesterol, Hemograma..." />
                @if (searchTerm()) {
                  <button matSuffix mat-icon-button (click)="searchTerm.set('')" aria-label="Limpiar">
                    <mat-icon>close</mat-icon>
                  </button>
                }
              </mat-form-field>
            </div>

            <div class="field-group cat-col">
              <label class="explicit-label">Filtrar por Área / Categoría</label>
              <mat-form-field appearance="outline" subscriptSizing="dynamic" class="w-full">
                <mat-select [ngModel]="selectedCategoryId()" (ngModelChange)="selectedCategoryId.set($event)">
                  <mat-option value="">Todas las áreas</mat-option>
                  @for (cat of categories(); track cat.id) {
                    <mat-option [value]="cat.id">{{ cat.name }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            </div>
          </div>

          @if (isLoading()) {
            <div class="loading-box">
              <mat-progress-spinner diameter="40" mode="indeterminate"></mat-progress-spinner>
              <span>Cargando catálogo clínico...</span>
            </div>
          } @else {
            <mat-tab-group animationDuration="150ms" class="catalog-tabs">
              <!-- TAB 1: ESTUDIOS INDIVIDUALES -->
              <mat-tab [label]="'Estudios Individuales (' + filteredStudies().length + ')'">
                <div class="catalog-list">
                  @if (filteredStudies().length === 0) {
                    <div class="empty-catalog">
                      <mat-icon>search_off</mat-icon>
                      <p>No se encontraron estudios con ese criterio de búsqueda.</p>
                    </div>
                  }
                  @for (s of filteredStudies(); track s.id) {
                    <div
                      class="catalog-item"
                      [class.selected]="isSelected('STUDY_' + s.id)"
                      (click)="toggleStudy(s)">
                      <div class="item-main">
                        <div class="item-top">
                          <span class="code-pill">{{ s.code }}</span>
                          <strong class="item-name">{{ s.name }}</strong>
                          @if (s.category?.name) {
                            <span class="cat-pill">{{ s.category?.name }}</span>
                          }
                        </div>
                        <div class="item-rec">
                          <mat-icon>tips_and_updates</mat-icon>
                          <span>{{ getStudyRecommendation(s) }}</span>
                        </div>
                      </div>
                      <div class="item-right">
                        <span class="price-text">Q{{ s.individual_price | number:'1.2-2' }}</span>
                        <button
                          type="button"
                          mat-icon-button
                          [color]="isSelected('STUDY_' + s.id) ? 'primary' : undefined"
                          (click)="$event.stopPropagation(); toggleStudy(s)">
                          <mat-icon>{{ isSelected('STUDY_' + s.id) ? 'check_circle' : 'add_circle_outline' }}</mat-icon>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </mat-tab>

              <!-- TAB 2: PERFILES / PAQUETES -->
              <mat-tab [label]="'Perfiles y Paquetes (' + filteredProfiles().length + ')'">
                <div class="catalog-list">
                  @if (filteredProfiles().length === 0) {
                    <div class="empty-catalog">
                      <mat-icon>view_list</mat-icon>
                      <p>No se encontraron perfiles con ese criterio.</p>
                    </div>
                  }
                  @for (p of filteredProfiles(); track p.id) {
                    <div
                      class="catalog-item"
                      [class.selected]="isSelected('PROFILE_' + p.id)"
                      (click)="toggleProfile(p)">
                      <div class="item-main">
                        <div class="item-top">
                          <span class="code-pill profile">{{ p.code }}</span>
                          <strong class="item-name">{{ p.name }}</strong>
                          <span class="cat-pill">{{ p.studies?.length || 0 }} estudios</span>
                        </div>
                        <div class="item-rec">
                          <mat-icon>tips_and_updates</mat-icon>
                          <span>{{ getProfileRecommendation(p) }}</span>
                        </div>
                      </div>
                      <div class="item-right">
                        <span class="price-text">Q{{ (p.calculated_price || 0) | number:'1.2-2' }}</span>
                        <button
                          type="button"
                          mat-icon-button
                          [color]="isSelected('PROFILE_' + p.id) ? 'primary' : undefined"
                          (click)="$event.stopPropagation(); toggleProfile(p)">
                          <mat-icon>{{ isSelected('PROFILE_' + p.id) ? 'check_circle' : 'add_circle_outline' }}</mat-icon>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </mat-tab>
            </mat-tab-group>
          }
        </mat-card>

        <!-- ===============================================================
             COLUMNA DERECHA: DATOS DEL CLIENTE Y MENSAJE DE WHATSAPP
             =============================================================== -->
        <mat-card class="whatsapp-card">
          <div class="section-header">
            <div class="title-wrap">
              <div class="icon-badge green">
                <mat-icon>chat</mat-icon>
              </div>
              <div>
                <h3>2. Resumen y Mensaje de WhatsApp</h3>
                <p>Revise los costos, recomendaciones y envíe con un clic</p>
              </div>
            </div>
          </div>

          <!-- Datos opcionales del destinatario -->
          <div class="recipient-grid">
            <div class="field-group">
              <label class="explicit-label">Nombre del Paciente / Cliente (Opcional)</label>
              <mat-form-field appearance="outline" subscriptSizing="dynamic" class="w-full">
                <mat-icon matPrefix>person_outline</mat-icon>
                <input
                  matInput
                  [ngModel]="clientName()"
                  (ngModelChange)="onClientNameChange($event)"
                  placeholder="Ej. María López" />
              </mat-form-field>
            </div>

            <div class="field-group">
              <label class="explicit-label">Número de WhatsApp (Opcional)</label>
              <mat-form-field appearance="outline" subscriptSizing="dynamic" class="w-full">
                <span matTextPrefix class="prefix-spaced">+502</span>
                <input
                  matInput
                  type="tel"
                  [ngModel]="whatsappPhone()"
                  (ngModelChange)="whatsappPhone.set($event)"
                  placeholder="Ej. 42407376" />
              </mat-form-field>
            </div>
          </div>

          <!-- Lista compacta de exámenes seleccionados con edición de recomendación si se desea -->
          @if (selectedItems().length === 0) {
            <div class="empty-selection">
              <mat-icon>playlist_add</mat-icon>
              <p class="empty-title">Aún no ha seleccionado exámenes</p>
              <p class="empty-desc">Seleccione uno o varios estudios del catálogo izquierdo para armar la cotización de WhatsApp.</p>
            </div>
          } @else {
            <div class="selected-items-box">
              @for (item of selectedItems(); track item.key) {
                <div class="sel-row">
                  <div class="sel-info">
                    <div class="sel-title-line">
                      <strong>{{ item.name }}</strong>
                      <span class="sel-price">Q{{ item.price | number:'1.2-2' }}</span>
                    </div>
                    <input
                      class="rec-inline-input"
                      [ngModel]="item.recommendation"
                      (ngModelChange)="updateItemRecommendation(item.key, $event)"
                      placeholder="Recomendación para este estudio..."
                      matTooltip="Puede editar la recomendación de este examen si lo desea" />
                  </div>
                  <button
                    type="button"
                    mat-icon-button
                    color="warn"
                    (click)="removeItem(item.key)"
                    matTooltip="Quitar de la cotización">
                    <mat-icon>delete_outline</mat-icon>
                  </button>
                </div>
              }
            </div>

            <!-- Descuento opcional y Total -->
            <div class="totals-section">
              <div class="discount-row">
                <div class="field-group discount-field">
                  <label class="explicit-label">Descuento Especial (Q)</label>
                  <mat-form-field appearance="outline" subscriptSizing="dynamic" class="w-full">
                    <span matTextPrefix class="prefix-spaced">Q</span>
                    <input
                      matInput
                      type="number"
                      min="0"
                      [max]="subtotal()"
                      step="1"
                      [ngModel]="discount()"
                      (ngModelChange)="onDiscountChange($event)" />
                  </mat-form-field>
                </div>

                <div class="totals-numbers">
                  <div class="t-line">
                    <span>Subtotal:</span>
                    <span>Q{{ subtotal() | number:'1.2-2' }}</span>
                  </div>
                  @if (discount() > 0) {
                    <div class="t-line discount-text">
                      <span>Descuento:</span>
                      <span>-Q{{ discount() | number:'1.2-2' }}</span>
                    </div>
                  }
                  <div class="t-line grand-total">
                    <span>TOTAL:</span>
                    <strong>Q{{ total() | number:'1.2-2' }}</strong>
                  </div>
                </div>
              </div>
            </div>

            <!-- Vista previa editable del mensaje de WhatsApp -->
            <div class="preview-block">
              <div class="preview-header">
                <label class="explicit-label">Vista Previa del Mensaje para WhatsApp</label>
                @if (customMessageOverride() !== null) {
                  <button type="button" mat-button color="primary" class="btn-restore" (click)="resetCustomMessage()">
                    Restaurar texto automático
                  </button>
                }
              </div>
              <textarea
                class="whatsapp-textarea"
                rows="10"
                [ngModel]="finalMessage()"
                (ngModelChange)="customMessageOverride.set($event)"></textarea>
            </div>

            <!-- Botones de Acción -->
            <div class="whatsapp-actions">
              <button type="button" mat-stroked-button color="primary" class="btn-copy" (click)="copyMessage()">
                <span class="btn-inline">
                  <mat-icon>content_copy</mat-icon>
                  <span>Copiar Mensaje</span>
                </span>
              </button>

              <button type="button" mat-flat-button class="btn-whatsapp" (click)="sendViaWhatsApp()">
                <span class="btn-inline">
                  <mat-icon>send</mat-icon>
                  <span>Enviar por WhatsApp</span>
                </span>
              </button>
            </div>
          }
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .quotations-page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 1rem;
    }

    .page-title {
      margin: 0;
      font-size: 1.5rem;
      font-weight: 800;
      color: #0f172a;
    }

    .page-subtitle {
      margin: 0.25rem 0 0;
      font-size: 0.9rem;
      color: #64748b;
    }

    .quotation-layout {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 1.25rem;
      align-items: start;

      @media (max-width: 1024px) {
        grid-template-columns: 1fr;
      }
    }

    .catalog-card,
    .whatsapp-card {
      padding: 1.25rem;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
    }

    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1rem;
      flex-wrap: wrap;
    }

    .title-wrap {
      display: flex;
      align-items: center;
      gap: 0.75rem;

      h3 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
        color: #0f172a;
      }

      p {
        margin: 2px 0 0;
        font-size: 0.8rem;
        color: #64748b;
      }
    }

    .icon-badge {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;

      &.blue {
        background: #e0f2fe;
        color: #0284c7;
      }

      &.green {
        background: #dcfce7;
        color: #16a34a;
      }
    }

    .selected-counter {
      background: #e0f2fe;
      color: #0369a1;
      font-weight: 700;
      font-size: 0.78rem;
      padding: 4px 10px;
      border-radius: 999px;
    }

    .filters-grid {
      display: grid;
      grid-template-columns: 1.3fr 1fr;
      gap: 0.75rem;
      margin-bottom: 0.75rem;

      @media (max-width: 640px) {
        grid-template-columns: 1fr;
      }
    }

    .recipient-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
      margin-bottom: 1rem;

      @media (max-width: 640px) {
        grid-template-columns: 1fr;
      }
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .explicit-label {
      font-size: 0.8rem;
      font-weight: 600;
      color: #334155;
    }

    .w-full {
      width: 100%;
    }

    .prefix-spaced {
      padding-left: 12px;
      padding-right: 6px;
      font-weight: 600;
      color: #475569;
    }

    .loading-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      padding: 2.5rem 1rem;
      color: #64748b;
    }

    .catalog-list {
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
      max-height: 520px;
      overflow-y: auto;
      padding: 0.75rem 0.25rem 0.25rem;
    }

    .catalog-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.75rem 0.9rem;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      background: #ffffff;
      cursor: pointer;
      transition: all 0.15s ease;

      &:hover {
        border-color: #7dd3fc;
        background: #f8fafc;
      }

      &.selected {
        border-color: #0284c7;
        background: #f0f9ff;
      }
    }

    .item-main {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      flex: 1;
    }

    .item-top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }

    .code-pill {
      font-family: monospace;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 5px;
      background: #e0f2fe;
      color: #0369a1;

      &.profile {
        background: #ede9fe;
        color: #6d28d9;
      }
    }

    .cat-pill {
      font-size: 0.7rem;
      padding: 2px 7px;
      border-radius: 999px;
      background: #f1f5f9;
      color: #475569;
      font-weight: 600;
    }

    .item-name {
      font-size: 0.92rem;
      color: #0f172a;
    }

    .item-rec {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 0.78rem;
      color: #64748b;

      mat-icon {
        font-size: 15px;
        width: 15px;
        height: 15px;
        color: #d97706;
        flex-shrink: 0;
      }
    }

    .item-right {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .price-text {
      font-weight: 800;
      font-size: 0.95rem;
      color: #0f766e;
    }

    .empty-catalog,
    .empty-selection {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 2.25rem 1rem;
      color: #64748b;
      background: #f8fafc;
      border: 1px dashed #cbd5e1;
      border-radius: 10px;

      mat-icon {
        font-size: 38px;
        width: 38px;
        height: 38px;
        color: #94a3b8;
        margin-bottom: 0.5rem;
      }

      .empty-title {
        margin: 0;
        font-weight: 700;
        color: #334155;
      }

      .empty-desc {
        margin: 4px 0 0;
        font-size: 0.82rem;
        max-width: 320px;
      }
    }

    .selected-items-box {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-height: 230px;
      overflow-y: auto;
      margin-bottom: 0.9rem;
      padding-right: 2px;
    }

    .sel-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.6rem 0.75rem;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }

    .sel-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
      min-width: 0;
    }

    .sel-title-line {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 0.88rem;
      color: #0f172a;
    }

    .sel-price {
      font-weight: 700;
      color: #0f766e;
      flex-shrink: 0;
    }

    .rec-inline-input {
      width: 100%;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 0.78rem;
      color: #334155;
      background: #ffffff;
      box-sizing: border-box;

      &:focus {
        outline: none;
        border-color: #0284c7;
      }
    }

    .totals-section {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 0.85rem;
      margin-bottom: 0.9rem;
    }

    .discount-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .discount-field {
      width: 170px;
    }

    .totals-numbers {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 170px;
      flex: 1;
    }

    .t-line {
      display: flex;
      justify-content: space-between;
      font-size: 0.85rem;
      color: #475569;

      &.discount-text {
        color: #dc2626;
      }

      &.grand-total {
        margin-top: 4px;
        padding-top: 4px;
        border-top: 1px solid #cbd5e1;
        font-size: 1.05rem;
        color: #0f172a;

        strong {
          color: #0284c7;
        }
      }
    }

    .preview-block {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 1rem;
    }

    .preview-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .btn-restore {
      font-size: 0.76rem;
      height: 28px;
      line-height: 28px;
    }

    .whatsapp-textarea {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #bbf7d0;
      background: #f0fdf4;
      border-radius: 10px;
      padding: 0.75rem 0.9rem;
      font-family: inherit;
      font-size: 0.85rem;
      line-height: 1.45;
      color: #14532d;
      resize: vertical;

      &:focus {
        outline: none;
        border-color: #16a34a;
      }
    }

    .whatsapp-actions {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;

      button {
        flex: 1 1 auto;
        height: 44px;
        font-weight: 700;
      }
    }

    .btn-whatsapp {
      background-color: #16a34a !important;
      color: #ffffff !important;
    }

    .btn-inline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;

      mat-icon {
        font-size: 19px;
        width: 19px;
        height: 19px;
        line-height: 19px;
      }
    }
  `]
})
export class QuotationBuilderComponent implements OnInit {
  private studyService = inject(StudyService);
  private snackBar = inject(MatSnackBar);

  readonly isLoading = signal<boolean>(true);
  readonly categories = signal<StudyCategory[]>([]);
  readonly studies = signal<Study[]>([]);
  readonly profiles = signal<StudyProfile[]>([]);

  readonly searchTerm = signal<string>('');
  readonly selectedCategoryId = signal<string>('');

  readonly clientName = signal<string>('');
  readonly whatsappPhone = signal<string>('');
  readonly discount = signal<number>(0);
  readonly selectedItems = signal<QuotationItem[]>([]);
  readonly customMessageOverride = signal<string | null>(null);

  readonly filteredStudies = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const catId = this.selectedCategoryId();
    return this.studies().filter(s => {
      const matchCat = !catId || s.category_id === catId;
      const matchTerm =
        !term ||
        s.name.toLowerCase().includes(term) ||
        s.code.toLowerCase().includes(term) ||
        (s.preparation_instructions || '').toLowerCase().includes(term);
      return matchCat && matchTerm;
    });
  });

  readonly filteredProfiles = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    return this.profiles().filter(p => {
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) ||
        p.code.toLowerCase().includes(term) ||
        (p.description || '').toLowerCase().includes(term)
      );
    });
  });

  readonly subtotal = computed(() =>
    this.selectedItems().reduce((sum, item) => sum + Number(item.price || 0), 0)
  );

  readonly total = computed(() =>
    Math.max(0, this.subtotal() - Number(this.discount() || 0))
  );

  readonly generatedMessage = computed(() => {
    const items = this.selectedItems();
    if (items.length === 0) return '';

    const name = this.clientName().trim();
    const greeting = name
      ? `Hola *${name}*, reciba un cordial saludo de *Laboratorio Clínico BioSalud Huehuetenango*.`
      : `Reciba un cordial saludo de *Laboratorio Clínico BioSalud Huehuetenango*.`;

    const lines: string[] = [
      greeting,
      '',
      'Le compartimos la cotización y recomendaciones para sus exámenes de laboratorio:',
      ''
    ];

    items.forEach((item, idx) => {
      lines.push(`${idx + 1}. *${item.name}* — *Q${item.price.toFixed(2)}*`);
      if (item.recommendation?.trim()) {
        lines.push(`   • _Recomendación:_ ${item.recommendation.trim()}`);
      }
    });

    lines.push('');
    if (this.discount() > 0) {
      lines.push(`Subtotal: Q${this.subtotal().toFixed(2)}`);
      lines.push(`Descuento especial: -Q${Number(this.discount()).toFixed(2)}`);
    }
    lines.push(`*TOTAL A PAGAR: Q${this.total().toFixed(2)}*`);
    lines.push('');
    lines.push('📍 Manzana G, Casa 24 Residenciales Valle del Quetzal Km. 28 zona 0, San Juan Sacatepéquez');
    lines.push('📞 Teléfono / WhatsApp: 4240-7376');
    lines.push('Quedamos a su entera disposición.');

    return lines.join('\n');
  });

  readonly finalMessage = computed(() => {
    const override = this.customMessageOverride();
    return override !== null ? override : this.generatedMessage();
  });

  async ngOnInit(): Promise<void> {
    this.isLoading.set(true);
    try {
      const [cats, studiesRes, profs] = await Promise.all([
        this.studyService.getCategories(true),
        this.studyService.getStudies({ activeOnly: true, limit: 500 }),
        this.studyService.getProfiles({ activeOnly: true })
      ]);
      this.categories.set(cats);
      this.studies.set(studiesRes.data || []);
      this.profiles.set(profs || []);
    } finally {
      this.isLoading.set(false);
    }
  }

  getStudyRecommendation(study: Study): string {
    if (study.preparation_instructions?.trim()) {
      return study.preparation_instructions.trim();
    }
    const n = (study.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (n.includes('colesterol') || n.includes('triglicerido') || n.includes('lipid')) {
      return 'Ayuno de 10 a 12 horas (solo puede beber agua pura).';
    }
    if (n.includes('glucosa') || n.includes('urico') || n.includes('insulina')) {
      return 'Ayuno mínimo de 8 horas.';
    }
    if (n.includes('orina') || n.includes('urocultivo') || n.includes('ego')) {
      return 'Recolectar la primera orina de la mañana en frasco estéril previo aseo genital.';
    }
    if (n.includes('heces') || n.includes('copro')) {
      return 'Recolectar muestra reciente en recipiente estéril limpio y seco.';
    }
    return 'No requiere ayuno estricto; presentarse en horario de toma de muestra.';
  }

  getProfileRecommendation(profile: StudyProfile): string {
    const studyRecs = (profile.studies || [])
      .map(s => s.preparation_instructions?.trim())
      .filter((r): r is string => !!r);
    const uniqueRecs = Array.from(new Set(studyRecs));
    if (uniqueRecs.length > 0) {
      return uniqueRecs.join(' | ');
    }
    if (profile.description?.trim()) {
      return profile.description.trim();
    }
    return 'Presentarse en ayuno de 8 a 12 horas según indicación de laboratorio.';
  }

  isSelected(key: string): boolean {
    return this.selectedItems().some(i => i.key === key);
  }

  toggleStudy(study: Study): void {
    const key = `STUDY_${study.id}`;
    if (this.isSelected(key)) {
      this.removeItem(key);
      return;
    }
    this.customMessageOverride.set(null);
    this.selectedItems.update(list => [
      ...list,
      {
        key,
        type: 'STUDY',
        id: study.id,
        code: study.code,
        name: study.name,
        price: Number(study.individual_price || 0),
        recommendation: this.getStudyRecommendation(study)
      }
    ]);
  }

  toggleProfile(profile: StudyProfile): void {
    const key = `PROFILE_${profile.id}`;
    if (this.isSelected(key)) {
      this.removeItem(key);
      return;
    }
    this.customMessageOverride.set(null);
    this.selectedItems.update(list => [
      ...list,
      {
        key,
        type: 'PROFILE',
        id: profile.id,
        code: profile.code,
        name: `Perfil: ${profile.name}`,
        price: Number(profile.calculated_price || 0),
        recommendation: this.getProfileRecommendation(profile)
      }
    ]);
  }

  removeItem(key: string): void {
    this.customMessageOverride.set(null);
    this.selectedItems.update(list => list.filter(i => i.key !== key));
  }

  updateItemRecommendation(key: string, newRec: string): void {
    this.customMessageOverride.set(null);
    this.selectedItems.update(list =>
      list.map(i => (i.key === key ? { ...i, recommendation: newRec } : i))
    );
  }

  onClientNameChange(val: string): void {
    this.customMessageOverride.set(null);
    this.clientName.set(val);
  }

  onDiscountChange(val: any): void {
    this.customMessageOverride.set(null);
    const num = Math.max(0, Number(val || 0));
    this.discount.set(Math.min(num, this.subtotal()));
  }

  resetCustomMessage(): void {
    this.customMessageOverride.set(null);
  }

  clearQuotation(): void {
    this.selectedItems.set([]);
    this.discount.set(0);
    this.clientName.set('');
    this.whatsappPhone.set('');
    this.customMessageOverride.set(null);
  }

  async copyMessage(): Promise<void> {
    const text = this.finalMessage();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      this.snackBar.open('Mensaje de cotización copiado al portapapeles.', 'OK', { duration: 3000 });
    } catch {
      this.snackBar.open('No se pudo copiar automáticamente; seleccione el texto manualmente.', 'Cerrar', { duration: 3500 });
    }
  }

  sendViaWhatsApp(): void {
    const text = this.finalMessage();
    if (!text) return;

    const digits = (this.whatsappPhone() || '').replace(/\D/g, '');
    let phoneParam = '';
    if (digits.length === 8) {
      phoneParam = `502${digits}`;
    } else if (digits.length > 8) {
      phoneParam = digits;
    }

    const url = phoneParam
      ? `https://wa.me/${phoneParam}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    window.open(url, '_blank');
  }
}
