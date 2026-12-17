import {status} from '../../server/handler.mjs';
export default (req,res) => {
  if (process.env.VERCEL_GIT_COMMIT_REF === 'qa/device-preview') {
    return res.status(200).json({available:false});
  }
  return status(req,res);
};
