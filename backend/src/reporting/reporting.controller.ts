import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { ReportingService } from './reporting.service';
import {
  ReportFilterDto,
  AuditLogQueryDto,
  ActivityLogQueryDto,
  RequestReportExportDto,
} from './dto';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class ReportingController {
  constructor(private readonly reportingService: ReportingService) {}

  // ================= SUPER ADMIN REPORTS =================

  @Get('admin/reports/sales')
  @Roles('SUPER_ADMIN')
  async getSalesReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getSalesReport(query);
  }

  @Get('admin/reports/admin-sales')
  @Roles('SUPER_ADMIN')
  async getAdminSalesReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getAdminSalesReport(query);
  }

  @Get('admin/reports/revenue')
  @Roles('SUPER_ADMIN')
  async getRevenueReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getRevenueReport(query);
  }

  @Get('admin/reports/commission')
  @Roles('SUPER_ADMIN')
  async getCommissionReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getCommissionReport(query);
  }

  @Get('admin/reports/settlements')
  @Roles('SUPER_ADMIN')
  async getSettlementsReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getSettlementsReport(query);
  }

  @Get('admin/reports/sellers')
  @Roles('SUPER_ADMIN')
  async getSellersReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getSellersReport(query);
  }

  @Get('admin/reports/products')
  @Roles('SUPER_ADMIN')
  async getProductsReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getProductsReport(query);
  }

  @Get('admin/reports/inventory')
  @Roles('SUPER_ADMIN')
  async getInventoryReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getInventoryReport(query);
  }

  @Get('admin/reports/verifications')
  @Roles('SUPER_ADMIN')
  async getVerificationsReport(@Query() query: ReportFilterDto) {
    return this.reportingService.getVerificationsReport(query);
  }

  @Get('admin/audit-logs')
  @Roles('SUPER_ADMIN')
  async getAuditLogs(@Query() query: AuditLogQueryDto) {
    return this.reportingService.getAuditLogs(query);
  }

  @Get('admin/activity-logs')
  @Roles('SUPER_ADMIN')
  async getActivityLogs(@Query() query: ActivityLogQueryDto) {
    return this.reportingService.getActivityLogs(query);
  }

  @Post('admin/reports/export')
  @Roles('SUPER_ADMIN')
  async exportReport(
    @Req() req: any,
    @Body() dto: RequestReportExportDto,
  ) {
    return this.reportingService.requestReportExport(req.user.sub, dto);
  }

  @Get('reports/:reportId')
  @Roles('CUSTOMER', 'SELLER', 'SUPER_ADMIN')
  async getReportById(
    @Req() req: any,
    @Param('reportId') reportId: string,
  ) {
    return this.reportingService.getReportMetadataById(
      req.user.sub,
      req.user.roleName,
      reportId,
    );
  }

  @Get('reports/:reportId/download')
  @Roles('CUSTOMER', 'SELLER', 'SUPER_ADMIN')
  async downloadReport(
    @Req() req: any,
    @Param('reportId') reportId: string,
    @Res() reply: any,
  ) {
    const file = await this.reportingService.downloadReportFile(
      req.user.sub,
      req.user.role || req.user.roleName,
      reportId,
    );
    return reply
      .header('Content-Type', file.contentType)
      .header('Content-Disposition', `attachment; filename="${file.fileName}"`)
      .send(file.buffer);
  }

  // ================= SELLER ANALYTICS =================

  @Get('sellers/me/analytics')
  @Roles('SELLER')
  async getSellerAnalytics(@Req() req: any, @Query() query: ReportFilterDto) {
    return this.reportingService.getSellerAnalytics(req.user.sub, query);
  }
}
