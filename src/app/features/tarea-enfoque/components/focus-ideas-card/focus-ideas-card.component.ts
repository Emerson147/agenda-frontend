import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Idea, TipoConversionIdea } from '../../../../core/models/idea.model';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3DividerComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';

export interface IdeaConversionSelection {
  readonly idea: Idea;
  readonly tipo: TipoConversionIdea;
}

@Component({
  selector: 'app-focus-ideas-card',
  standalone: true,
  imports: [
    FormsModule,
    M3CardComponent,
    M3DividerComponent,
    M3ButtonComponent,
    M3TextFieldComponent,
  ],
  templateUrl: './focus-ideas-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FocusIdeasCardComponent {
  readonly ideas = input.required<readonly Idea[]>();

  readonly addIdea = output<string>();
  readonly convertIdea = output<IdeaConversionSelection>();
  readonly dismissIdea = output<Idea>();
  readonly deleteIdea = output<Idea>();

  readonly draft = signal('');
  readonly convertingId = signal<string | null>(null);
  readonly canSubmit = computed(() => this.draft().trim().length > 0);

  toggleConvertPicker(ideaId: string): void {
    this.convertingId.update((current) => (current === ideaId ? null : ideaId));
  }

  cancelConvertPicker(): void {
    this.convertingId.set(null);
  }

  selectConversion(idea: Idea, tipo: TipoConversionIdea): void {
    this.convertingId.set(null);
    this.convertIdea.emit({ idea, tipo });
  }

  onSubmit(event?: Event): void {
    event?.preventDefault();
    const text = this.draft().trim();
    if (!text) return;
    this.addIdea.emit(text);
    this.draft.set('');
  }
}
