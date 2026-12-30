import axios from "axios";
import param from "./gpm_param";
import { ElMessage } from "element-plus";

const vcs_axios = axios.create({
    baseURL: param.backend_host
})
function isCanceledRequest(err) {
    return axios.isCancel(err) || err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.message === 'canceled';
}

vcs_axios.interceptors.request.use(
    (config) => {
        return config
    },
    (err) => {
        if (isCanceledRequest(err))
            return Promise.reject(err);
        console.log(err + '請求失敗')
        ElMessage.error({
            message: "請求失敗"
        })
        return Promise.reject(err);
    }
);


vcs_axios.interceptors.response.use(
    (res) => {
        return res
    },
    (err) => {
        if (isCanceledRequest(err))
            return Promise.reject(err);
        var config = err.config;
        console.log(err)

        ElMessage.error({
            message: `請求 /${config.url}回應失敗`
        })
        return Promise.reject(err);
    },

);

export default vcs_axios;