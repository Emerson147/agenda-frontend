import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  formatTime24h,
  M3TimePickerComponent,
  parseTime24h,
} from './time-picker.component';

describe('M3TimePickerComponent', () => {
  let fixture: ComponentFixture<M3TimePickerComponent>;
  let component: M3TimePickerComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [M3TimePickerComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(M3TimePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('converts 12h and 24h edge cases cleanly (midnight, noon, afternoon)', () => {
    expect(parseTime24h('00:30')).toEqual({ hour24: 0, hour12: 12, minute: 30, period: 'AM' });
    expect(parseTime24h('12:00')).toEqual({ hour24: 12, hour12: 12, minute: 0, period: 'PM' });
    expect(parseTime24h('14:45')).toEqual({ hour24: 14, hour12: 2, minute: 45, period: 'PM' });

    expect(formatTime24h(12, 30, 'AM')).toBe('00:30');
    expect(formatTime24h(12, 0, 'PM')).toBe('12:00');
    expect(formatTime24h(2, 45, 'PM')).toBe('14:45');
  });

  it('steps hours across AM/PM boundary, steps minutes by 5, and switches AM/PM cleanly', () => {
    const emitted: string[] = [];
    component.valueChange.subscribe((v) => emitted.push(v));

    component.value.set('11:00');
    component.stepHour(1);
    expect(component.value()).toBe('12:00');
    expect(component.parsed().period).toBe('PM');

    component.stepMinute(5);
    expect(component.value()).toBe('12:05');

    component.setPeriod('AM');
    expect(component.value()).toBe('00:05');

    component.selectPreset('20:30');
    expect(component.value()).toBe('20:30');
    expect(emitted).toEqual(['12:00', '12:05', '00:05', '20:30']);
  });

  it('supports 24h mode by hiding AM/PM, displaying 00-23 hours, and formatting presets in 24h', () => {
    fixture.componentRef.setInput('format', '24h');
    fixture.componentRef.setInput('presets', ['14:00', '18:30']);
    component.value.set('14:05');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(component.hourDisplay()).toBe('14');
    expect(component.formatChipLabel('14:00')).toBe('14:00');
    expect(el.textContent).not.toContain('AM');
    expect(el.textContent).not.toContain('PM');
    expect(el.textContent).toContain('14:00');
  });
});
