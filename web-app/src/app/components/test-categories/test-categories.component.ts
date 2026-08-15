import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

declare var bootstrap: any;

@Component({
  selector: 'app-test-categories',
  templateUrl: './test-categories.component.html',
  styleUrls: ['./test-categories.component.css']
})
export class TestCategoriesComponent implements OnInit {
  categories: any[] = [];
  loading = false;
  searchTerm = '';
  currentPage = 1;
  itemsPerPage = 10;
  totalItems = 0;
  totalPages = 0;
  categoryForm!: FormGroup;
  editMode = false;
  selectedCategoryId: number | null = null;
  modal: any;
  saving = false;

  constructor(
    private apiService: ApiService,
    private formBuilder: FormBuilder,
    private authService: AuthService,
    private toastService: ToastService
  ) { }

  ngOnInit() {
    this.initForm();
    this.loadCategories();
  }

  initForm() {
    this.categoryForm = this.formBuilder.group({
      name: ['', Validators.required]
    });
  }

  loadCategories() {
    this.loading = true;
    const params: any = {
      page: this.currentPage,
      limit: this.itemsPerPage,
      search: this.searchTerm
    };

    this.apiService.getTestCategories(params).subscribe({
      next: (response) => {
        console.log('Categories data received:', response);
        this.categories = response.data;
        this.totalItems = response.total;
        this.totalPages = Math.ceil(this.totalItems / this.itemsPerPage);
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading categories:', error);
        this.loading = false;
      }
    });
  }

  applyFilters() {
    this.currentPage = 1;
    this.loadCategories();
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadCategories();
    }
  }

  previousPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadCategories();
    }
  }

  openModal(category?: any) {
    this.editMode = !!category;
    this.selectedCategoryId = category?.id || null;
    if (category) {
      this.categoryForm.patchValue(category);
    } else {
      this.categoryForm.reset();
    }
    this.modal = new bootstrap.Modal(document.getElementById('categoryModal'));
    this.modal.show();
  }

  onSubmit() {
    if (this.categoryForm.invalid || this.saving) {
      if (this.categoryForm.invalid) {
        this.categoryForm.markAllAsTouched();
        this.toastService.warning('Please fill all required fields');
      }
      return;
    }
    const data = this.categoryForm.value;
    this.saving = true;

    if (this.editMode && this.selectedCategoryId) {
      this.apiService.updateTestCategory(this.selectedCategoryId, data).subscribe({
        next: () => {
          this.saving = false;
          this.modal.hide();
          this.toastService.success('Category updated successfully!');
          this.loadCategories();
        },
        error: (error) => {
          this.saving = false;
          console.error('Error updating category:', error);
        }
      });
    } else {
      this.apiService.createTestCategory(data).subscribe({
        next: () => {
          this.saving = false;
          this.modal.hide();
          this.toastService.success('Category created successfully!');
          this.loadCategories();
        },
        error: (error) => {
          this.saving = false;
          console.error('Error creating category:', error);
        }
      });
    }
  }

  deleteCategory(id: number) {
    if (confirm('Are you sure you want to delete this category?')) {
      this.apiService.deleteTestCategory(id).subscribe({
        next: () => {
          this.toastService.success('Category deleted successfully');
          this.loadCategories();
        },
        error: (error) => console.error('Error deleting category:', error)
      });
    }
  }
}
