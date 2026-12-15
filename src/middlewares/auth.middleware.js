import ApiError from "../utils/apiError";
import asyncHandler from "../utils/asyncHandler";

import jwt from "jsonwebtoken";
import { User } from "../models/user.model";

export const verifyJWT= asyncHandler(async(req,_,next)=>{
    //access token 
  try {
     const token =  req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ","");
  
     if(!token){ //token Doesnt exists 
      throw new ApiError(401,"Unauthorized Request");
     }
     //Decoded Information by verify --- using jwt 
     const decoderToken = jwt.verify(token,process.env.ACCESS_TOKEN_SECRET);
     //find user 
     const user = await User.findById(decoderToken?._id).select("-password -refreshToken");
  
     if(!user){
      throw new ApiError(401,"Invalid Access Token")
     }
  
     //now we are sure we have user 
  
     req.user = user; //object creation
     next();
  
  } catch (error) {
    throw new ApiError(401,error?.message || "Invalid Access Token");
  }




})