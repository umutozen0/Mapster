using BasarStajApp.Models;
using BasarStajApp.Models.Dtos;
using BasarStajApp.Models.Entity;

public interface IObjectService
{
    ApiResponse<List<MyGeometry>> GetAll();
    ApiResponse<MyGeometry> GetById(int id);
    ApiResponse<PointDto> Add(PointDto dto);
    ApiResponse<PointDto> Update(int id, PointDto dto);
    ApiResponse<MyGeometry> Delete(int id);
    ApiResponse<List<PointDto>> AddRange(List<PointDto> dtos);
    Task AddEntityAsync(MyGeometry entity);
    MyGeometry GetEntityById(int id);
    Task UpdateEntityAsync(MyGeometry entity);

    // TryParseGeometry Controller’dan erişebilsin diye
    bool TryParseGeometry(string wkt, out NetTopologySuite.Geometries.Geometry geom);
    Task<(List<MyGeometry> Items, int TotalCount)> GetPagedAsync(int page, int pageSize);

}
