import axios from "axios";
import toast from "react-hot-toast";

const BASE_URL = "http://localhost:5282/api/Point";
export const API_HOST = BASE_URL.replace("/api/Point", "");

// Tüm konumları getir (harita için)
export const getAllPoints = async () => {
  try {
    const res = await axios.get(`${BASE_URL}/GetAll`);
    return res.data.data || [];
  } catch (error) {
    const errorMsg = error.response?.data?.message || "Konumlar yüklenirken hata oluştu";
    toast.error(errorMsg);
    return [];
  }
};

// Sayfalı konumları getir (panel için)
export const getPagedPoints = async (page = 1, pageSize = 20) => {
  try {
    const res = await axios.get(`${BASE_URL}/GetPaged?page=${page}&pageSize=${pageSize}`);
    return {
      data: res.data.data || [],
      totalCount: res.data.totalCount || 0,
      page: res.data.page || 1,
      pageSize: res.data.pageSize || pageSize,
      totalPages: Math.ceil((res.data.totalCount || 0) / pageSize)
    };
  } catch (error) {
    const errorMsg = error.response?.data?.message || "Konumlar yüklenirken hata oluştu";
    toast.error(errorMsg);
    return { data: [], totalCount: 0, page: 1, pageSize, totalPages: 0 };
  }
};

// LineString'leri tiplerine göre getir
export const getLineStringsByType = async (type) => {
  try {
    const allPoints = await getAllPoints();
    return allPoints.filter(p => p.type === "LineString" && p.dbType === type);
  } catch (error) {
    console.error("LineString'ler yüklenirken hata:", error);
    return [];
  }
};

export const addPoint = async ({ name, wkt, images, type, parentLineId }) => {
  try {
    let res;
    
    if (images && images.length > 0) {
      const fd = new FormData();
      fd.append("name", name || "");
      fd.append("wkt", wkt || "");
      if (type) fd.append("type", type);
      if (parentLineId) fd.append("parentLineId", parentLineId.toString());
      
      images.forEach((file) => fd.append("files", file));
      
      res = await axios.post(`${BASE_URL}/AddWithFiles`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    } else {
      const payload = { name, wkt };
      if (type) payload.type = type;
      if (parentLineId) payload.parentLineId = parentLineId;
      
      res = await axios.post(`${BASE_URL}/Add`, payload);
    }
    
    
  } catch (error) {
    const errorMsg = error.response?.data?.message || "Konum eklenirken hata oluştu";
    toast.error(errorMsg);
    throw error;
  }
};

export const updatePoint = async ({ id, name, wkt, images, keepExistingImages = true, type, parentLineId }) => {
  try {
    let res;
    
    if (images && images.length > 0) {
      const fd = new FormData();
      fd.append("name", name || "");
      fd.append("wkt", wkt || "");
      fd.append("keepExistingImages", keepExistingImages.toString());
      if (type) fd.append("type", type);
      if (parentLineId) fd.append("parentLineId", parentLineId.toString());
      
      images.forEach((file) => fd.append("files", file));
      
      res = await axios.put(`${BASE_URL}/UpdateWithFiles/${id}`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    } else {
      const payload = { name, wkt };
      if (type) payload.type = type;
      if (parentLineId) payload.parentLineId = parentLineId;
      
      res = await axios.put(`${BASE_URL}/Update/${id}`, payload);
    }
    
    toast.success(res.data?.message || "Konum başarıyla güncellendi");
    return res.data;
  } catch (error) {
    const errorMsg = error.response?.data?.message || "Konum güncellenirken hata oluştu";
    toast.error(errorMsg);
    throw error;
  }
};

export const deletePoint = async (id) => {
  try {
    const res = await axios.delete(`${BASE_URL}/Delete/${id}`);
    toast.success(res.data?.message || "Konum başarıyla silindi");
    return res.data;
  } catch (error) {
    const errorMsg = error.response?.data?.message || "Konum silinirken hata oluştu";
    toast.error(errorMsg);
    throw error;
  }
};