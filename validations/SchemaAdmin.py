from pydantic import BaseModel, Field, EmailStr

class Schema_Signup(BaseModel):
    admin_name:str
    admin_email: EmailStr
    admin_password: str = Field(min_length=8)

class Schema_Login(BaseModel):
    admin_email: EmailStr
    admin_password: str