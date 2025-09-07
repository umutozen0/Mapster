using BasarStajApp.Data;
using BasarStajApp.Models;
using BasarStajApp.Models.Dtos;
using BasarStajApp.Models.Entity;
using BasarStajApp.Resources;
using BasarStajApp.Helpers;
using NetTopologySuite.Geometries;

namespace BasarStajApp.Services
{
    public class ADONetObjectService : IObjectService
    {
        private readonly PointRepository _repo;

        public ADONetObjectService(PointRepository repo) => _repo = repo;

        private static bool IsValidGeom(Geometry geom)
        {
            if (geom is null) return false;
            return geom is Point || geom is LineString || geom is Polygon;
        }

        private static PointDto ToDto(MyGeometry entity)
        {
            return new PointDto
            {
                Name = entity.Name,
                WKT = WktConverter.ToWkt(entity.WKT)
            };
        }

        public ApiResponse<List<MyGeometry>> GetAll()
        {
            try
            {
                var data = _repo.GetAllFromDb();
                return new ApiResponse<List<MyGeometry>>(true, Messages.AllPointListed, data);
            }
            catch (Exception ex)
            {
                return new ApiResponse<List<MyGeometry>>(false, ex.Message);
            }
        }

        public ApiResponse<MyGeometry> GetById(int id)
        {
            try
            {
                var p = _repo.GetByIdFromDb(id);
                if (p is null) return new ApiResponse<MyGeometry>(false, Messages.PointNotFound);
                return new ApiResponse<MyGeometry>(true, Messages.PointFound, p);
            }
            catch (Exception ex)
            {
                return new ApiResponse<MyGeometry>(false, ex.Message);
            }
        }

        public ApiResponse<PointDto> Add(PointDto dto)
        {
            try
            {
                if (dto is null || string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.WKT))
                    return new ApiResponse<PointDto>(false, Messages.InvalidNameWKT);

                var geom = WktConverter.ToGeometry(dto.WKT);
                if (!IsValidGeom(geom))
                    return new ApiResponse<PointDto>(false, Messages.InvalidData);

                var entity = new MyGeometry { Name = dto.Name, WKT = geom };
                var added = _repo.AddToDb(entity);

                return new ApiResponse<PointDto>(true, Messages.PointAdded, ToDto(added));
            }
            catch
            {
                return new ApiResponse<PointDto>(false, Messages.InvalidData);
            }
        }

        public ApiResponse<PointDto> Update(int id, PointDto dto)
        {
            try
            {
                var geom = WktConverter.ToGeometry(dto.WKT);
                if (!IsValidGeom(geom))
                    return new ApiResponse<PointDto>(false, Messages.InvalidData);

                var entity = new MyGeometry { Name = dto.Name, WKT = geom };
                var updated = _repo.UpdateInDb(id, entity);
                if (updated is null)
                    return new ApiResponse<PointDto>(false, Messages.PointNotFound);

                return new ApiResponse<PointDto>(true, Messages.PointUpdated, ToDto(updated));
            }
            catch
            {
                return new ApiResponse<PointDto>(false, Messages.InvalidData);
            }
        }

        public ApiResponse<MyGeometry> Delete(int id)
        {
            try
            {
                var deleted = _repo.DeleteFromDb(id);
                if (deleted is null) return new ApiResponse<MyGeometry>(false, Messages.PointNotFound);
                return new ApiResponse<MyGeometry>(true, Messages.PointDeleted, deleted);
            }
            catch (Exception ex)
            {
                return new ApiResponse<MyGeometry>(false, ex.Message);
            }
        }

        public ApiResponse<List<PointDto>> AddRange(List<PointDto> dtos)
        {
            try
            {
                if (dtos is null || dtos.Count == 0)
                    return new ApiResponse<List<PointDto>>(false, Messages.ListEmpty);

                var entities = new List<MyGeometry>();
                foreach (var dto in dtos)
                {
                    if (dto is null || string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.WKT))
                        return new ApiResponse<List<PointDto>>(false, Messages.InvalidNameWKT);

                    var geom = WktConverter.ToGeometry(dto.WKT);
                    if (!IsValidGeom(geom))
                        return new ApiResponse<List<PointDto>>(false, Messages.InvalidData);

                    entities.Add(new MyGeometry { Name = dto.Name, WKT = geom });
                }

                var added = _repo.AddRangeToDb(entities);
                return new ApiResponse<List<PointDto>>(true, Messages.AllPointAdded,
                    added.Select(ToDto).ToList());
            }
            catch
            {
                return new ApiResponse<List<PointDto>>(false, Messages.InvalidData);
            }
        }

        public Task AddEntityAsync(MyGeometry entity)
        {
            // TODO: ADO.NET INSERT işlemi burada yazılacak
            throw new NotImplementedException();
        }

        public MyGeometry GetEntityById(int id)
        {
            // TODO: ADO.NET SELECT işlemi burada yazılacak
            throw new NotImplementedException();
        }

        public Task UpdateEntityAsync(MyGeometry entity)
        {
            // TODO: ADO.NET UPDATE işlemi burada yazılacak
            throw new NotImplementedException();
        }


        public Task<(List<MyGeometry> Items, int TotalCount)> GetPagedAsync(int page, int pageSize)
        {
            var data = _repo.GetPagedFromDb(page, pageSize, out int totalCount);
            return Task.FromResult((data, totalCount));
        }



        public bool TryParseGeometry(string wkt, out Geometry geom)
        {
            try
            {
                var reader = new NetTopologySuite.IO.WKTReader();
                geom = reader.Read(wkt);
                return true;
            }
            catch
            {
                geom = null;
                return false;
            }
        }
    }
}
