import { Directive, ElementRef, OnInit, Renderer2, Input } from '@angular/core';

@Directive({
  selector: '[appScrollAnimate]',
  standalone: true
})
export class ScrollAnimateDirective implements OnInit {
  @Input() animation: 'fadeUp' | 'fadeIn' | 'slideLeft' = 'fadeUp';
  @Input() delay = 0;
  @Input() threshold = 0.1;

  constructor(private el: ElementRef, private renderer: Renderer2) {}

  ngOnInit() {
    // 1) Set transition property and delay inline
    this.renderer.setStyle(this.el.nativeElement, 'transition', 'opacity 0.5s ease-out, transform 0.5s ease-out');
    if (this.delay > 0) {
      this.renderer.setStyle(this.el.nativeElement, 'transition-delay', `${this.delay}ms`);
    }

    // 2) Set initial hidden states inline
    this.renderer.setStyle(this.el.nativeElement, 'opacity', '0');
    if (this.animation === 'fadeUp') {
      this.renderer.setStyle(this.el.nativeElement, 'transform', 'translateY(24px)');
    } else if (this.animation === 'slideLeft') {
      this.renderer.setStyle(this.el.nativeElement, 'transform', 'translateX(24px)');
    }

    // 3) Intersection Observer mapping
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              // Add class 'animated'
              this.renderer.addClass(this.el.nativeElement, 'animated');
              
              // Transition to final animated states
              this.renderer.setStyle(this.el.nativeElement, 'opacity', '1');
              if (this.animation === 'fadeUp' || this.animation === 'slideLeft') {
                this.renderer.setStyle(this.el.nativeElement, 'transform', 'translateY(0)');
              }
              
              // Unobserve immediately after the first trigger
              observer.unobserve(this.el.nativeElement);
            }
          });
        },
        {
          threshold: this.threshold
        }
      );

      observer.observe(this.el.nativeElement);
    } else {
      // Fallback in case IntersectionObserver is unsupported
      this.renderer.setStyle(this.el.nativeElement, 'opacity', '1');
      if (this.animation === 'fadeUp' || this.animation === 'slideLeft') {
        this.renderer.setStyle(this.el.nativeElement, 'transform', 'translateY(0)');
      }
    }
  }
}
export default ScrollAnimateDirective;
