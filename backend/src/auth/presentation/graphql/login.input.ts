import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

@InputType()
export class LoginInput {
  @Field()
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @MaxLength(254, {
    message: 'El correo electrónico excede la longitud permitida',
  })
  email: string;

  @Field()
  @IsString({ message: 'La contraseña no es válida' })
  @Length(1, 128, { message: 'La contraseña no tiene una longitud válida' })
  password: string;
}
