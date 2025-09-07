using BasarStajApp.Data;
using BasarStajApp.Models.Entity;
using BasarStajApp.Repositories.Interfaces;

namespace BasarStajApp.Repositories.Implementations
{
    public class UnitOfWork : IUnitOfWork
    {
        private readonly AppDbContext _context;
        public IGenericRepository<MyGeometry> Points { get; }

        public UnitOfWork(AppDbContext context)
        {
            _context = context;
            Points = new GenericRepository<MyGeometry>(_context);
        }

        public async Task<int> CompleteAsync() => await _context.SaveChangesAsync();

        public void Dispose() => _context.Dispose();
    }
}
