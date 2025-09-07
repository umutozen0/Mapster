using System.ComponentModel.DataAnnotations;

namespace BasarStajApp.Models.Dtos
{
    public class PointDto
    {
        public  string Name { get; set; } 
        public  string WKT { get; set; }
        public string Type { get; set; }
        public int? ParentLineId { get; set; }
    }
}
