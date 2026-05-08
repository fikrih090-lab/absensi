import {
  IsEmail, IsNotEmpty, IsString, IsOptional, IsUUID,
  MaxLength, IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

export class CreateUserDto {
  @ApiProperty() @IsNotEmpty() @IsString() @MaxLength(20) employeeId: string;
  @ApiProperty() @IsNotEmpty() @IsEmail() email: string;
  @ApiProperty() @IsNotEmpty() @IsString() password: string;
  @ApiProperty() @IsNotEmpty() @IsString() @MaxLength(100) firstName: string;
  @ApiPropertyOptional() @IsOptional() @IsString() lastName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiProperty() @IsNotEmpty() @IsUUID() roleId: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() departmentId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() shiftId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() telegramChatId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() whatsappNumber?: string;
}

export class UpdateUserDto extends PartialType(CreateUserDto) {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isActive?: boolean;
}
