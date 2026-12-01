from config.db_connection import admin_collection
from validations.SchemaAdmin import Schema_Signup, Schema_Login
from config.security import Password_hasher, Password_verification
from fastapi import APIRouter
from bson.objectid import ObjectId

adminRoutes= APIRouter()

@adminRoutes.post("/Signup")
def AdminSignup(admin_data:Schema_Signup):
    try:
        existing_mail= admin_collection.find_one({"admin_email":admin_data.admin_email})
        if existing_mail:
            return{"status":"error",
                "message":"Email is already registered"}

        created_admin= admin_collection.insert_one({
            "admin_name":admin_data.admin_name,
            "admin_email":admin_data.admin_email,
            "admin_password":Password_hasher(admin_data.admin_password)
        })

        return{
            "status":"success",
            "data":{
                "_id":str(created_admin.inserted_id),
                "admin_name":admin_data.admin_name,
                "admin_email":admin_data.admin_email
                },
            "message":"Admin registered successfuly"
        }

    except Exception as e:
        return{
            "status":"error",
            "data":[],
            "message":str(e)
        }


@adminRoutes.post("/Login")
def AdminLogin(login_data:Schema_Login):
    try:
        req_admin= admin_collection.find_one({"admin_email":login_data.admin_email})
        if not req_admin:
            return{
                "status":"error",
                "message":"Email not found please register first"}
        
        verify= Password_verification(login_data.admin_password,req_admin["admin_password"])
        if not verify:
            return{"message":"password incorrect"}

        return{
            "status":"success",
            "message":"Login success"
        }

    except Exception as e:
        {
        "status": "error",
        "data":[],
        "message": str(e)
        }