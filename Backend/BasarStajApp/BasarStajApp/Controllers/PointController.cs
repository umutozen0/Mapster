using BasarStajApp.Models.Dtos;
using BasarStajApp.Models.Entity;
using BasarStajApp.Resources;
using BasarStajApp.Services;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;

namespace BasarStajApp.Controllers
{
    [ApiController]
    [Route("api/[controller]/[action]")]
    [EnableCors("AllowFrontend")]

    public class PointController : ControllerBase
    {
        private readonly IObjectService _service;

        public PointController(IObjectService service) => _service = service;

        [HttpGet]
        public async Task<IActionResult> GetPaged(int page = 1, int pageSize = 10)
        {
            var (items, totalCount) = await _service.GetPagedAsync(page, pageSize);

            return Ok(new
            {
                Data = items,
                TotalCount = totalCount,
                Page = page,
                PageSize = pageSize
            });
        }



        [HttpGet]
        public IActionResult GetAll()
        {
            var resp = _service.GetAll();
            return Ok(resp);
        }

        [HttpGet("{id}")]
        public IActionResult GetById(int id)
        {
            var resp = _service.GetById(id);
            if (!resp.Success && resp.Message.Contains(Messages.PointNotFound))
                return NotFound(resp);

            return Ok(resp);
        }

        [HttpPost]
        public IActionResult Add([FromBody] PointDto dto)
        {

            if (!ModelState.IsValid) return BadRequest(ModelState);

            var resp = _service.Add(dto);
            if (!resp.Success) return BadRequest(resp);

            return Ok(resp); 
        }

        [HttpPut("{id}")]
        public IActionResult Update(int id, [FromBody] PointDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);

            var resp = _service.Update(id, dto);
            if (!resp.Success && resp.Message.Contains(Messages.PointNotFound))
                return NotFound(resp);

            return Ok(resp);
        }

        [HttpDelete("{id}")]
        public IActionResult Delete(int id)
        {
            var resp = _service.Delete(id);
            if (!resp.Success && resp.Message.Contains(Messages.PointNotFound))
                return NotFound(resp);

            return Ok(resp);
        }

        [HttpPost]
        public IActionResult AddRange([FromBody] List<PointDto> dtos)
        {
            if (dtos is null || dtos.Count == 0)
                return BadRequest(Messages.ListEmpty);

            var resp = _service.AddRange(dtos);
            if (!resp.Success) return BadRequest(resp);

            return Ok(resp);
        }
        [HttpPost]
        [RequestSizeLimit(50_000_000)] // 50 MB sınır
        public async Task<IActionResult> AddWithFiles([FromForm] string name, [FromForm] string wkt, [FromForm] List<IFormFile> files)
        {
            if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(wkt))
                return BadRequest(Messages.InvalidNameWKT);

            if (!_service.TryParseGeometry(wkt, out var geom))

                return BadRequest(Messages.InvalidData);

            var savedPaths = new List<string>();
            if (files != null && files.Count > 0)
            {
                foreach (var file in files)
                {
                    var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads");
                    if (!Directory.Exists(uploadsDir))
                        Directory.CreateDirectory(uploadsDir);

                    var fileName = $"{Guid.NewGuid()}{Path.GetExtension(file.FileName)}";
                    var filePath = Path.Combine(uploadsDir, fileName);

                    using (var stream = new FileStream(filePath, FileMode.Create))
                        await file.CopyToAsync(stream);

                    savedPaths.Add($"/uploads/{fileName}");
                }
            }

            var entity = new MyGeometry
            {
                Name = name,
                WKT = geom,
                ImagePaths = System.Text.Json.JsonSerializer.Serialize(savedPaths)
            };

            await _service.AddEntityAsync(entity); // Yeni bir AddEntityAsync servisi ekleyeceğiz
            return Ok(new { Success = true, Message = Messages.PointAdded, Data = entity });
        }

        [HttpPut("{id}")]
        [RequestSizeLimit(50_000_000)]
        public async Task<IActionResult> UpdateWithFiles(int id, [FromForm] string name, [FromForm] string wkt, [FromForm] List<IFormFile> files)
        {
            var entity = _service.GetEntityById(id); // yeni helper method
            if (entity == null)
                return NotFound(Messages.PointNotFound);

            if (!string.IsNullOrWhiteSpace(name))
                entity.Name = name;

            if (!string.IsNullOrWhiteSpace(wkt) && !_service.TryParseGeometry(wkt, out var geom))
                entity.WKT = geom;

            var savedPaths = new List<string>();
            if (files != null && files.Count > 0)
            {
                foreach (var file in files)
                {
                    var uploadsDir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads");
                    if (!Directory.Exists(uploadsDir))
                        Directory.CreateDirectory(uploadsDir);

                    var fileName = $"{Guid.NewGuid()}{Path.GetExtension(file.FileName)}";
                    var filePath = Path.Combine(uploadsDir, fileName);

                    using (var stream = new FileStream(filePath, FileMode.Create))
                        await file.CopyToAsync(stream);

                    savedPaths.Add($"/uploads/{fileName}");
                }

                var existingPaths = string.IsNullOrWhiteSpace(entity.ImagePaths)
                    ? new List<string>()
                    : System.Text.Json.JsonSerializer.Deserialize<List<string>>(entity.ImagePaths);

                existingPaths.AddRange(savedPaths);
                entity.ImagePaths = System.Text.Json.JsonSerializer.Serialize(existingPaths);
            }

            await _service.UpdateEntityAsync(entity);
            return Ok(new { Success = true, Message = Messages.PointUpdated, Data = entity });
        }

    }
}
