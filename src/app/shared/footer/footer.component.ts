import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isChristmasSeason } from '../../core/utils/season';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  year = new Date().getFullYear();
  xmas = isChristmasSeason();
}