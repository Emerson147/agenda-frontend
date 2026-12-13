import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Idea } from '../../../../core/models/idea.model';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3DividerComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';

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
  readonly convertIdea = output<Idea>();
  readonly dismissIdea = output<Idea>();

  readonly draft = signal('');
  readonly canSubmit = computed(() => this.draft().trim().length > 0);

  onSubmit(event?: Event): void {
    event?.preventDefault();
    const text = this.draft().trim();
    if (!text) return;
    this.addIdea.emit(text);
    this.draft.set('');
  }
}
