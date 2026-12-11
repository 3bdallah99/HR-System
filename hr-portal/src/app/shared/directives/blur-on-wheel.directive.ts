import { Directive, ElementRef, HostListener, inject } from '@angular/core';

/**
 * Put on `<input type="number">`: scrolling the page over a focused number input
 * no longer changes its value (the input loses focus instead).
 */
@Directive({ selector: 'input[blurOnWheel]', standalone: true })
export class BlurOnWheelDirective {
  private el = inject<ElementRef<HTMLInputElement>>(ElementRef);

  @HostListener('wheel')
  onWheel() {
    this.el.nativeElement.blur();
  }
}
