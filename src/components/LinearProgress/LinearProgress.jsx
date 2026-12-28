import { linearProgressClasses, styled } from "@mui/material";
import MuiLinearProgress from "@mui/material/LinearProgress";

const LinearProgress = styled(MuiLinearProgress, {
  shouldForwardProp: (prop) => !["height"].includes(prop),
})(({ theme }) => ({
  borderRadius: 5,
  [`&.${linearProgressClasses.root}`]: {
    height: 7,
  },
  [`&.${linearProgressClasses.colorPrimary}`]: {
    backgroundColor: "#EAECF0",
  },
  [`& .${linearProgressClasses.bar}`]: {
    borderRadius: 5,
    backgroundColor: theme.palette.primary.main,
  },
}));

export default LinearProgress;
