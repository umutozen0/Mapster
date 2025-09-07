using BasarStajApp.Helpers;
using BasarStajApp.Models;
using BasarStajApp.Models.Dtos;
using BasarStajApp.Models.Entity;
using BasarStajApp.Repositories;
using BasarStajApp.Repositories.Interfaces;
using BasarStajApp.Resources;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;
using NetTopologySuite.IO;

namespace BasarStajApp.Services
{
    public class EFObjectService : IObjectService
    {
        private readonly IUnitOfWork _unitOfWork;

        public EFObjectService(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        private static PointDto ToDto(Models.Entity.MyGeometry p) =>
            new PointDto { Name = p.Name, WKT = WktConverter.ToWkt(p.WKT) };

        private static bool IsValidNameAndWkt(PointDto dto) =>
            dto != null && !string.IsNullOrWhiteSpace(dto.Name) && !string.IsNullOrWhiteSpace(dto.WKT);

        public bool TryParseGeometry(string wkt, out Geometry geometry)
        {
            try
            {
                var reader = new WKTReader();
                geometry = reader.Read(wkt);
                return true;
            }
            catch
            {
                geometry = null;
                return false;
            }
        }


        public ApiResponse<List<Models.Entity.MyGeometry>> GetAll()
        {
            try
            {
                var list = _unitOfWork.Points.GetAllAsync().Result.ToList();
                return new ApiResponse<List<Models.Entity.MyGeometry>>(true, Messages.AllPointListed, list);
            }
            catch (Exception ex)
            {
                return new ApiResponse<List<Models.Entity.MyGeometry>>(false, ex.Message);
            }
        }

        public ApiResponse<Models.Entity.MyGeometry> GetById(int id)
        {
            try
            {
                var entity = _unitOfWork.Points.GetByIdAsync(id).Result;
                if (entity is null)
                    return new ApiResponse<Models.Entity.MyGeometry>(false, Messages.PointNotFound);

                return new ApiResponse<Models.Entity.MyGeometry>(true, Messages.PointFound, entity);
            }
            catch (Exception ex)
            {
                return new ApiResponse<Models.Entity.MyGeometry>(false, ex.Message);
            }
        }

        public ApiResponse<PointDto> Add(PointDto dto)
        {
            try
            {
                if (!IsValidNameAndWkt(dto))
                    return new ApiResponse<PointDto>(false, Messages.InvalidNameWKT);

                if (!TryParseGeometry(dto.WKT, out var geom))
                    return new ApiResponse<PointDto>(false, Messages.InvalidData);

                // Eğer point bir LineString'e bağlı ise tip kontrolü yap
                if (dto.ParentLineId.HasValue)
                {
                    var parent = _unitOfWork.Points.GetByIdAsync(dto.ParentLineId.Value).Result;
                    if (parent == null)
                        return new ApiResponse<PointDto>(false, Messages.LineNotFound);

           
                    // ✅ Tip kontrolü sabit resource ile
                    if (parent.Type == "A" && dto.Type != "A")
                        return new ApiResponse<PointDto>(false, Messages.InvalidPointTypeForA);

                    if (parent.Type == "B" && dto.Type != "B")
                        return new ApiResponse<PointDto>(false, Messages.InvalidPointTypeForB);
                }

                var entity = new Models.Entity.MyGeometry
                {
                    Name = dto.Name,
                    WKT = geom,
                    Type = dto.Type,
                    ParentLineId = dto.ParentLineId
                };

                _unitOfWork.Points.AddAsync(entity).Wait();
                _unitOfWork.CompleteAsync().Wait();

                return new ApiResponse<PointDto>(true, Messages.PointAdded, ToDto(entity));
            }
            catch (Exception ex)
            {
                return new ApiResponse<PointDto>(false, ex.Message);
            }
        }


        public ApiResponse<PointDto> Update(int id, PointDto dto)
        {
            try
            {
                var entity = _unitOfWork.Points.GetByIdAsync(id).Result;
                if (entity is null)
                    return new ApiResponse<PointDto>(false, Messages.PointNotFound);

                if (!IsValidNameAndWkt(dto))
                    return new ApiResponse<PointDto>(false, Messages.InvalidNameWKT);

                if (!TryParseGeometry(dto.WKT, out var geom))
                    return new ApiResponse<PointDto>(false, Messages.InvalidData);

                entity.Name = dto.Name;
                entity.WKT = geom;

                _unitOfWork.Points.Update(entity);
                _unitOfWork.CompleteAsync().Wait();

                return new ApiResponse<PointDto>(true, Messages.PointUpdated, ToDto(entity));
            }
            catch (Exception ex)
            {
                return new ApiResponse<PointDto>(false, ex.Message);
            }
        }

        public ApiResponse<Models.Entity.MyGeometry> Delete(int id)
        {
            try
            {
                var entity = _unitOfWork.Points.GetByIdAsync(id).Result;
                if (entity is null)
                    return new ApiResponse<Models.Entity.MyGeometry>(false, Messages.PointNotFound);

                _unitOfWork.Points.Remove(entity);
                _unitOfWork.CompleteAsync().Wait();

                return new ApiResponse<Models.Entity.MyGeometry>(true, Messages.PointDeleted, entity);
            }
            catch (Exception ex)
            {
                return new ApiResponse<Models.Entity.MyGeometry>(false, ex.Message);
            }
        }

        public ApiResponse<List<PointDto>> AddRange(List<PointDto> dtos)
        {
            try
            {
                if (dtos == null || dtos.Count == 0)
                    return new ApiResponse<List<PointDto>>(false, Messages.ListEmpty);

                var entities = new List<Models.Entity.MyGeometry>();

                foreach (var dto in dtos)
                {
                    if (!IsValidNameAndWkt(dto))
                        return new ApiResponse<List<PointDto>>(false, Messages.InvalidNameWKT);

                    if (!TryParseGeometry(dto.WKT, out var geom))
                        return new ApiResponse<List<PointDto>>(false, Messages.InvalidData);

                    entities.Add(new Models.Entity.MyGeometry { Name = dto.Name, WKT = geom });
                }

                _unitOfWork.Points.AddRangeAsync(entities).Wait();
                _unitOfWork.CompleteAsync().Wait();

                var resultDtos = entities.Select(ToDto).ToList();
                return new ApiResponse<List<PointDto>>(true, Messages.AllPointAdded, resultDtos);
            }
            catch (Exception ex)
            {
                return new ApiResponse<List<PointDto>>(false, ex.Message);
            }
        }
        public async Task AddEntityAsync(MyGeometry entity)
        {
            await _unitOfWork.Points.AddAsync(entity);
            await _unitOfWork.CompleteAsync();
        }

        public MyGeometry GetEntityById(int id)
        {
            return _unitOfWork.Points.GetByIdAsync(id).Result;
        }

        public async Task UpdateEntityAsync(MyGeometry entity)
        {
            _unitOfWork.Points.Update(entity);
            await _unitOfWork.CompleteAsync();
        }

        public async Task<(List<MyGeometry> Items, int TotalCount)> GetPagedAsync(int page, int pageSize)
        {
            var query = _unitOfWork.Points.Query(); // IQueryable

            var totalCount = await query.CountAsync();

            var items = await query
                .OrderBy(p => p.Id)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return (items, totalCount);
        }



        // Private olanı istersen iç method olarak bırak
        private static bool TryParseGeometryInternal(string wkt, out Geometry g)
        {
            g = null;
            try
            {
                g = WktConverter.ToGeometry(wkt);
                return g is Point || g is LineString || g is Polygon;
            }
            catch
            {
                return false;
            }
        }
    }
}
