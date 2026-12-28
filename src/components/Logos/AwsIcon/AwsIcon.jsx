import React from "react";
import NextImage from "next/image";
import awsIcon from "../../../../public/assets/images/logos/awsCloud.svg";
import { styled } from "@mui/material";

const Image = styled(NextImage)(({}) => ({}));

const AwsIcon = (props) => {
  return <Image src={awsIcon} alt="aws-logo" {...props} />;
};

export default AwsIcon;
