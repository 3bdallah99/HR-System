/**
 * Position endpoints (PL.API/Controllers/PositionController.cs).
 * DTOs: Appllication/Features/Position/{Queries,Commands}/**.
 */

/**
 * GET /position → PaginatedResult<GetAllPositionsDto>; GET /position/{id} → GetPositionByIdDto (same shape).
 * Note: the backend does NOT return departmentId here, only departmentName.
 */
export interface Position {
  id: number;
  title: string;
  baseSalary: number;
  departmentName: string;
  employeeCount: number;
}

/** POST /position (→ int) and PUT /position/{id} (→ int). DELETE returns ApiResponse<bool>. */
export interface SavePositionDto {
  title: string;
  baseSalary: number;
  departmentId: number;
}
