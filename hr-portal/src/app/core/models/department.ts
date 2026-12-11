/**
 * Department endpoints (PL.API/Controllers/DepartmentController.cs).
 * DTOs: Appllication/Features/Department/{Queries,Commands}/**.
 */

/** GET /department → PaginatedResult<GetAllDepartmentsDto>. */
export interface Department {
  id: number;
  name: string;
  employeeCount: number;
  positionCount: number;
}

/** GET /department/{id} → GetDepartmentByIdDto. */
export interface DepartmentDetail {
  id: number;
  name: string;
  employeeCount: number;
  positions: PositionSummary[];
}

export interface PositionSummary {
  id: number;
  title: string;
  baseSalary: number;
}

/** POST /department (→ int) and PUT /department/{id} (→ string). */
export interface SaveDepartmentDto {
  name: string;
}
