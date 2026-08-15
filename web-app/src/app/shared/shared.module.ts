import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SearchableDropdownComponent } from './components/searchable-dropdown/searchable-dropdown.component';
import { ToastContainerComponent } from './components/toast-container/toast-container.component';

@NgModule({
  declarations: [
    SearchableDropdownComponent,
    ToastContainerComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule
  ],
  exports: [
    SearchableDropdownComponent,
    ToastContainerComponent
  ]
})
export class SharedModule { }
