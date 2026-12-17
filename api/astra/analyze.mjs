import {handle} from '../../server/handler.mjs';
export const config = {api:{bodyParser:false}};
export default (req,res) => {
  if (process.env.VERCEL_GIT_COMMIT_REF === 'qa/device-preview') {
    return res.status(403).json({error:'Analysis is disabled in this device check.'});
  }
  return handle(req,res);
};
