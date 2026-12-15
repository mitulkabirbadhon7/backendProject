import asynchHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/apiError.js";
import {User} from "../models/user.model.js"; //we didnt export as default so have to use {}
import {uploadOnCloudinary} from "../utils/cloudinary.js";
import ApiResponse from "../utils/apiResponse.js";


const generateAccessAndRefreshTokens = async(userId)=>{
    try{

        const user =await User.findById(userId);
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken() //refresh token have to save in database also 
        //add value in object
        user.refreshToken = refreshToken;
        await user.save({ validateBeforeSave: false }); //save in database

        return{accessToken,refreshToken}
    }
    catch(error){
        throw new ApiError(500,"something went wrong while generating refresh and access token ");
    }
}

const registerUser = asynchHandler( async (req,res)=>{ //async function because some work may delay 
    //steps:

    //get user details from frontend thorugh postman 
    //validation -- not empty all (ex : username, email,no)
    //check if user already exists : with username , email
    //check files exist or not : image , avatar
    //upload to cloudinary: image , avatar
    //create user Object - create entry in db
    //remove password and refresh token field from response 
    //check for user creation 
    //return response
    
    
    //1.get user details

    const {fullname, email, username, password}= req.body // in red.body data will come 
    console.log("email:",email);
    console.log("username:",username);
    

    //2.validation empty or not
    if(fullname ===""){
        throw new ApiError(400,"full name is required")
    }

    if(  [fullname,email,username,password].some((field)=> field?.trim()==="")){
       throw new ApiError(400,"All fields are required")
    }
    
    //3.check user already exist or not 

    const existedUser = await User.findOne({
        $or:[{ email }, { username }] //here used or check both email or username
    })
    if(existedUser){
        throw new ApiError(409,"User with email or username Already Exist"); //easy because we create a apierror file to handle 
    }
    //console.log(req.files); //check whats in the file 

    
   //4.check avatar localpath 
    const avatarLocalPath =req.files?.avatar[0]?.path;
   // const coverImageLocalPath =req.files?.coverImage[0]?.path;

    let coverImageLocalPath;

    if(req.files && Array.isArray(req.files.coverImage)&& req.files.coverImage.length >0){
        coverImageLocalPath = req.files.coverImage[0].path
    }
    if(!avatarLocalPath){
        throw new ApiError(400,"avatar file is required");
    }

    //5.upload on the cloudinary 
    const avatar =  await uploadOnCloudinary(avatarLocalPath);//it will take time so use await thats why the function is asyncHandler
    const coverImage = await uploadOnCloudinary(coverImageLocalPath);
    //check avatar availabe or not

    if(!avatar){
        throw new ApiError(400,"Avatar file  is Required");
    }

    //7.create object and entry in the database - user 

    const user = await User.create( //method and it takes object
        {
            fullname,
            avatar: avatar.url,//direct url can give because we validate avatar is present in previous
            coverImage:coverImage?.url||"", //if available then url takes other wise keep empty , because we didnt validate and it is not compulsary
            email,
            password,
            username:username.toLowerCase(),
        }
    )

     //8.check user create or not if created then remove password and refreshtoken
    const createdUser = await User.findById(user._id).select(

        "-password -refreshToken"

    )

    if(!createdUser){
        throw new ApiError(500,"Something Went wrong while registering the user")//server side error
    }
 
    //9.Return Response with proper ApiResponse file, import ApiResoponse 
    return res.status(201).json(

        new ApiResponse(200,createdUser,"User Registered Successfully") //check apiResoponse file what it takes 
    ) //all ok



})

const loginUser = asynchHandler(async(req,res)=>{

    //steps: 
    //data fetch from request body 
    //username,email is present or not
    //find the user
    //check password
    //access and refresh token generete 
    //send cookies token  to user 


    //1.Req body --> data
    const {email,username,password} = req.body
    //2.check username or email present or not 
    if(!username || !email ){
        throw new ApiError(400,"Username or Email is required");
    }

    //3.find by username or email
    const user= await User.findOne({ //User is mongoose, user is my created user 
        $or:[{email},{username}]
    })


    if(!user){
        throw new ApiError(404,"User Does Not Exit");
    }

    //4.Cheak Password
    const isPasswordValid = await user.isPasswordCorrect(password) //this password come from req.body
    if(!isPasswordValid){
        throw new ApiError(401,"Incorrect Password")
    }

    //5.genarete access and refresh token --need frequrently so make a function of this 

    const {accessToken,refreshToken} = await generateAccessAndRefreshTokens(user._id) //call the function and return token 

        const loggedInUser=await User.findById(user._id).select("-password -refreshToken")

    //6.send cookies
    const options ={
        httpOnly : true,
        secure : true,
    }
    return res
    .status(200)
    .cookie("accessToken",accessToken,options)
    .cookie("refreshToken",refreshToken,options)
    .json(
        new ApiResponse(
        200,
        {
            user: loggedInUser,accessToken,refreshToken,
        },
        "User Logged In Successfully"
        )
    )


})

const logoutUser = asynchHandler(async(req,res) =>{
    //remove refresh token from database
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                refreshToken: undefined,
            }
        },
        {
            new : true //return response we got that got new updated value
        }
    )
    //clear cookies 
    const options ={
        httpOnly : true,
        secure : true,
    }
    return res
    .status(200)
    .clearCookie("accessToken",options)
    .clearCookie("refreshToken",options)
    .json(new ApiResponse(200,{},"User LogOut Successfully"))
})

export {
    registerUser,
    loginUser,
    logoutUser,
}